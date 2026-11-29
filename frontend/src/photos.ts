import {Platform,Image} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Manipulator from 'expo-image-manipulator';
import {File,Paths} from 'expo-file-system';
import {readExif,validCoordinates,RecordValidationError} from './domain';
import {parse} from 'exifr';
import {compressWebPhoto,photoQuality} from './compressWebPhoto';

export function imageSize(uri:string){
 return new Promise<{width:number;height:number}>((resolve,reject)=>Image.getSize(uri,(width,height)=>resolve({width,height}),reject));
}

export async function photoPermission(request = true) {
  if (!request) {
    if (Platform.OS !== 'android') return false;
    try {
      const permission = await MediaLibrary.getPermissionsAsync(false, ['photo']);
      return permission.granted && permission.accessPrivileges === 'all';
    } catch { return false; }
  }
  if (Platform.OS === 'web') return true;
  try {
    const permission = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
    return permission.granted && (Platform.OS==='android'?permission.accessPrivileges==='all':permission.accessPrivileges!=='limited');
  } catch(error) {
    if(Platform.OS==='android')return false;
    throw error;
  }
}

export function cleanupPickedPhotos(assets: readonly {uri:string}[]) {
  if (Platform.OS === 'web') {
    for(const asset of assets)if(asset.uri.startsWith('blob:'))URL.revokeObjectURL(asset.uri);
    return;
  }
  const cache = new URL(Paths.cache.uri).href.replace(/\/?$/, '/');
  for (const asset of assets) {
    try {
      const uri = new URL(decodeURIComponent(asset.uri));
      if (uri.protocol !== 'file:' || !uri.href.startsWith(cache)) continue;
      const file = new File(uri.href);
      if (file.exists) file.delete();
    } catch { /* 캐시 정리 실패로 선택 결과나 원래 오류를 잃지 않도록 OS의 캐시 정리에 맡긴다. */ }
  }
}

export async function pickPhotos(fullAccess: boolean, source: 'system' | 'original' | 'camera' = 'system', capacity=20) {
  if(source==='camera'){
    if(Platform.OS!=='web' && !(await ImagePicker.requestCameraPermissionsAsync()).granted)throw new Error('카메라 권한을 허용하거나 사진 목록을 이용해 주세요.');
    const result=await ImagePicker.launchCameraAsync({mediaTypes:['images'],exif:true,quality:1});
    if(Platform.OS!=='web'||result.canceled)return result;
    const asset=result.assets[0],file=asset?.file;
    if(!file||!await validWebPhoto(file)){cleanupPickedPhotos(result.assets);throw new RecordValidationError('photos','JPEG 또는 PNG 사진을 확인해 주세요.');}
    return result;
  }
  if(Platform.OS==='web'){
    const result=await DocumentPicker.getDocumentAsync({type:source==='original'?'*/*':'image/*',multiple:true,base64:false});
    if(result.canceled)return {canceled:true as const,assets:null};
    if(capacity===20&&result.assets.length>20){cleanupPickedPhotos(result.assets);throw new RecordValidationError('photos','사진은 20장까지 선택할 수 있습니다.');}
    const assets:ImagePicker.ImagePickerAsset[]= [];let rejectedCount=0,overflow=0;
    for(const document of result.assets){
      try{
        if(assets.length>=capacity){overflow++;cleanupPickedPhotos([document]);continue;}
        const file=document.file;
        if(!file||!await validWebPhoto(file)||document.mimeType!==file.type)throw new Error('Invalid photo');
        const dimensions=await imageSize(document.uri);
        if(!dimensions.width||!dimensions.height||dimensions.width*dimensions.height>40000000)throw new Error('Invalid photo dimensions');
        assets.push({uri:document.uri,file,fileName:document.name,fileSize:file.size,mimeType:document.mimeType,type:'image',...dimensions});
      }catch{rejectedCount++;cleanupPickedPhotos([document]);}
    }
    if(!assets.length)throw new RecordValidationError('photos','선택한 사진을 읽을 수 없습니다. JPEG·PNG, 20 MiB·40메가픽셀 이하 사진을 선택해 주세요.');
    return {canceled:false as const,assets,rejectedCount,overflow};
  }
  if (source !== 'original' || Platform.OS !== 'android' || !fullAccess) {
    const result = await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:true,selectionLimit:20,exif:true,...(Platform.OS==='android'&&fullAccess?{legacy:true}:{})});
    if (capacity===20 && !result.canceled && result.assets.length > 20) {
      cleanupPickedPhotos(result.assets);
      throw new Error('사진은 20장까지 선택할 수 있습니다.');
    }
    return result;
  }
  // 원본 URI에서 미디어 ID와 EXIF를 확보한 뒤 앱 캐시로 복사한다.
  const result = await DocumentPicker.getDocumentAsync({type:['image/jpeg','image/png'],multiple:true,copyToCacheDirectory:false});
  if (result.canceled) return {canceled:true as const,assets:null};
  if (result.assets.length > 20) throw new Error('사진은 20장까지 선택할 수 있습니다.');
  const {randomUUID} = await import('expo-crypto');
  // File.copy는 Android content:// URI를 지원하지 않아 스트림 복사를 사용한다.
  const {copyAsync} = await import('expo-file-system/legacy');
  const assets: ImagePicker.ImagePickerAsset[] = [];
  let rejectedCount=0,firstError:unknown;
  for (const file of result.assets) {
    let copy:File|undefined;
    try {
      const uri = new URL(file.uri);
      const documentId=decodeURIComponent(uri.pathname).match(/\/document\/([^/]+)$/)?.[1]??'';
      const assetId=uri.hostname==='com.android.providers.media.documents'?documentId.match(/^image:(\d+)$/)?.[1]??null:uri.hostname==='com.android.providers.downloads.documents'?documentId.match(/^msf:(\d+)$/)?.[1]??null:null;
      const info = assetId ? await MediaLibrary.getAssetInfoAsync(assetId).catch(() => null) : null;
      copy = new File(Paths.cache, `${randomUUID()}.${file.mimeType === 'image/png' ? 'png' : 'jpg'}`);
      await copyAsync({from:file.uri,to:copy.uri});
      const fileSize = copy.size;
      if (!copy.exists || !Number.isSafeInteger(fileSize) || fileSize <= 0) throw new Error('사진 파일을 읽지 못했습니다. 다른 사진을 선택해 주세요.');
      if(fileSize>MAX_PHOTO_BYTES)throw new RecordValidationError('photos','사진은 20 MiB 이하여야 합니다.');
      const dimensions = await Image.getSize(copy.uri);
      assets.push({uri:copy.uri,assetId,fileName:file.name,fileSize,mimeType:file.mimeType,type:'image',exif:info?.exif ?? null,...dimensions});
    } catch(error) {
      rejectedCount++;firstError??=error;
      if(copy)cleanupPickedPhotos([copy]);
    }
  }
  if(!assets.length)throw firstError??new Error('사진 파일을 읽지 못했습니다. 다른 사진을 선택해 주세요.');
  return {canceled:false as const,assets,rejectedCount};
}

async function validWebPhoto(file:globalThis.File){
 if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>MAX_PHOTO_BYTES)return false;
 const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
 return file.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:
   file.type==='image/png'&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
}
const MAX_PHOTO_BYTES=20*1024*1024;
async function selectedFileMetadata(asset:ImagePicker.ImagePickerAsset){
  try{
    let file: {size:number;arrayBuffer:()=>Promise<ArrayBuffer>};
    if(Platform.OS==='web'){
      if(asset.file)file=asset.file;
      else if(asset.uri.startsWith('blob:')||asset.uri.startsWith('data:image/')){
        if(asset.uri.length>MAX_PHOTO_BYTES*1.4)throw new RecordValidationError('photos','사진은 20 MiB 이하여야 합니다.');
        file=await (await fetch(asset.uri)).blob();
      }else return readExif({});
    }else file=new File(asset.uri);
    if(!Number.isSafeInteger(file.size)||file.size<=0)return readExif({});
    if(file.size>MAX_PHOTO_BYTES)throw new RecordValidationError('photos','사진은 20 MiB 이하여야 합니다.');
    const bytes=await file.arrayBuffer();
    if(bytes.byteLength>MAX_PHOTO_BYTES)throw new RecordValidationError('photos','사진은 20 MiB 이하여야 합니다.');
    // EXIF 달력 날짜를 Date로 바꾸지 않고 필요한 작은 값만 반환한다.
    return readExif(await parse(new Uint8Array(bytes),{reviveValues:false,xmp:false,icc:false,iptc:false,jfif:false,ihdr:false,pick:['DateTimeOriginal','OffsetTimeOriginal','GPSLatitude','GPSLatitudeRef','GPSLongitude','GPSLongitudeRef']}) as Record<string,unknown>??{});
  }catch(error){if(error instanceof RecordValidationError)throw error;return readExif({});}
}
export async function photoMetadata(asset: ImagePicker.ImagePickerAsset) {
  const bytes=await selectedFileMetadata(asset),sdk=readExif(asset.exif??{});
  let library=readExif({}),location:{latitude:number;longitude:number}|undefined;
  if(Platform.OS!=='web'&&asset.assetId){
    try{const info=await MediaLibrary.getAssetInfoAsync(asset.assetId);library=readExif({...info.exif});if(info.location&&validCoordinates(info.location.latitude,info.location.longitude))location=info.location;}catch{ /* 선택한 파일/SDK 정보는 접근 거부와 별개로 유지한다. */ }
  }
  const date=[bytes,sdk,library].find(value=>value.captured_date)??sdk;
  const gps=[location,bytes,sdk,library].find(value=>value&&value.latitude!=null&&value.longitude!=null&&validCoordinates(value.latitude,value.longitude));
  return {captured_date:date.captured_date,captured_at:date.captured_at,latitude:gps?.latitude??null,longitude:gps?.longitude??null};
}

export async function compressPhoto(asset: ImagePicker.ImagePickerAsset, edge: number, maxBytes: number, format:'webp'|'jpeg'|'legacy'='legacy', quality=photoQuality) {
  if (Platform.OS === 'web') return compressWebPhoto(asset,edge,maxBytes,format,quality);
  const longest=edge===512||format==='legacy';
  let {width,height}=asset;
  const size=()=>longest?Math.max(width,height):width;
  let limit=edge,corrected=false;
  for(let attempt=0;attempt<5;attempt++){
    const actions=size()>limit?[{resize:longest&&height>width?{height:limit}:{width:limit}}]:[];
    const encodingQuality=format==='legacy'?[.8,.6,.4,.2,.2][attempt]:quality;
    const image=await Manipulator.manipulateAsync(asset.uri,actions,{compress:encodingQuality,format:format==='webp'?Manipulator.SaveFormat.WEBP:Manipulator.SaveFormat.JPEG});
    try {
      const actual=longest?Math.max(image.width,image.height):image.width;
      if(actual>limit){if(corrected)break;corrected=true;width=image.width;height=image.height;attempt--;continue;}
      const bytes=await new File(image.uri).arrayBuffer();
      if(format==='webp'){
        const header=new DataView(bytes);
        if(bytes.byteLength<12||header.getUint32(0)!==0x52494646||header.getUint32(8)!==0x57454250)throw new Error('WEBP_UNSUPPORTED');
      }
      if(bytes.byteLength>0&&bytes.byteLength<=maxBytes)return {width:image.width,height:image.height,bytes};
      if(format!=='legacy')limit=Math.max(1,Math.floor(actual*.75));
    }finally{if(image.uri!==asset.uri)cleanupPickedPhotos([image]);}
  }
  throw new Error('사진 압축에 실패했습니다. 다른 사진을 선택해 주세요.');
}

export async function cacheDraftPhoto(url:string):Promise<ImagePicker.ImagePickerAsset>{
 const response=await fetch(url);
 if(!response.ok)throw new Error('저장한 사진을 불러오지 못했어요.');
 const mime=response.headers.get('content-type')?.split(';')[0],bytes=await response.arrayBuffer();
 if(!['image/jpeg','image/webp'].includes(mime??'')||!bytes.byteLength||bytes.byteLength>20971520)throw new Error('저장한 사진을 확인하지 못했어요.');
 let uri:string;
 if(Platform.OS==='web')uri=URL.createObjectURL(new Blob([bytes],{type:mime}));
 else{
  const {randomUUID}=await import('expo-crypto');
  const file=new File(Paths.cache,randomUUID()+(mime==='image/webp'?'.webp':'.jpg'));
  uri=file.uri;
  try{file.create();file.write(new Uint8Array(bytes));}catch(error){cleanupPickedPhotos([{uri}]);throw error;}
 }
 try{return {uri,...await imageSize(uri),mimeType:mime,type:'image',fileSize:bytes.byteLength};}
 catch(error){cleanupPickedPhotos([{uri}]);throw error;}
}
