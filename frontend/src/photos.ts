import {Platform,Image,PermissionsAndroid} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as MediaLibrary from 'expo-media-library';
import * as Manipulator from 'expo-image-manipulator';
import {File,Paths} from 'expo-file-system';
import {readExif,validCoordinates,RecordValidationError} from './domain';
import {parse} from 'exifr';
import {compressWebPhoto,photoQuality} from './compressWebPhoto';
import {getPhotoChooser} from './photoChooser';

export function imageSize(uri:string){
 return new Promise<{width:number;height:number}>((resolve,reject)=>Image.getSize(uri,(width,height)=>resolve({width,height}),reject));
}

export async function photoPermission(request = true) {
  // FR-PHOTO-CHOOSER-01: Android는 저장소 권한(READ_MEDIA_IMAGES) 없이 시스템 선택기를 사용한다.
  if (Platform.OS === 'android') return false;
  if (!request) return false;
  if (Platform.OS === 'web') return true;
  try {
    const permission = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
    return permission.granted && permission.accessPrivileges !== 'limited';
  } catch(error) {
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

export const MAX_PICK_PHOTOS = 5;

export async function pickPhotos(fullAccess: boolean, source: 'system' | 'original' | 'camera' = 'system', capacity = MAX_PICK_PHOTOS) {
  const limit = Math.min(MAX_PICK_PHOTOS, Math.max(1, capacity));
  if(source==='camera'){
    if(Platform.OS!=='web' && !(await ImagePicker.requestCameraPermissionsAsync()).granted)throw new Error('카메라 권한을 허용하거나 사진 목록을 이용해 주세요.');
    const result=await ImagePicker.launchCameraAsync({mediaTypes:['images'],exif:true,quality:1});
    if(Platform.OS!=='web'||result.canceled)return result;
    const asset=result.assets[0],file=asset?.file;
    if(!file||!await detectWebPhotoMime(file)){cleanupPickedPhotos(result.assets);throw new RecordValidationError('photos','JPEG 또는 PNG 사진을 확인해 주세요.');}
    return result;
  }
  if(Platform.OS==='web'){
    // Android 모바일 웹에서 accept="image/*"는 GPS를 지우는 시스템 Photo Picker로 우회되므로 외부 갤러리·구글포토·파일 선택기를 연다.
    const androidWeb = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
    const result=await DocumentPicker.getDocumentAsync({type:androidWeb?'*/*':'image/*',multiple:limit!==1,base64:false});
    if(result.canceled)return {canceled:true as const,assets:null};
    const assets:ImagePicker.ImagePickerAsset[]= [];let rejectedCount=0,overflow=0;
    for(const document of result.assets){
      try{
        if(assets.length>=limit){overflow++;cleanupPickedPhotos([document]);continue;}
        const file=document.file;
        const mimeType=file?await detectWebPhotoMime(file):null;
        if(!file||!mimeType||(document.mimeType&&document.mimeType!==file.type&&document.mimeType!==mimeType))throw new Error('Invalid photo');
        const dimensions=await imageSize(document.uri);
        if(!dimensions.width||!dimensions.height||dimensions.width*dimensions.height>40000000)throw new Error('Invalid photo dimensions');
        assets.push({uri:document.uri,file,fileName:document.name,fileSize:file.size,mimeType,type:'image',...dimensions});
      }catch{rejectedCount++;cleanupPickedPhotos([document]);}
    }
    if(!assets.length)throw new RecordValidationError('photos','선택한 사진을 읽을 수 없습니다. JPEG·PNG, 20 MiB·40메가픽셀 이하 사진을 선택해 주세요.');
    return {canceled:false as const,assets,rejectedCount,overflow};
  }
  if (Platform.OS === 'android') {
    const chooser = getPhotoChooser();
    if (chooser) {
      // Android 10~16 MediaStore/DocumentsUI에서 사진 EXIF GPS가 마스킹되지 않도록 위치 메타데이터 권한만 요청한다(READ_MEDIA_IMAGES 미사용).
      try {
        const mediaLocation = PermissionsAndroid?.PERMISSIONS?.ACCESS_MEDIA_LOCATION;
        if (mediaLocation && PermissionsAndroid?.check && PermissionsAndroid?.request) {
          const granted = await PermissionsAndroid.check(mediaLocation);
          if (!granted) await PermissionsAndroid.request(mediaLocation);
        }
      } catch { /* 권한 요청을 지원하지 않거나 거부되어도 사진 선택은 계속 진행한다. */ }
      const picked = await chooser.pickImages(limit, '사진 선택');
      if (picked.canceled) return {canceled: true as const, assets: null};
      const mapped: ImagePicker.ImagePickerAsset[] = picked.assets.map(item => ({
        uri: item.uri, fileName: item.fileName, fileSize: item.fileSize,
        mimeType: item.mimeType, width: item.width, height: item.height, type: 'image', assetId: null, exif: item.exif ?? null,
      }));
      if (!mapped.length) throw new RecordValidationError('photos', '선택한 사진을 읽을 수 없습니다. JPEG·PNG, 20 MiB·40메가픽셀 이하 사진을 선택해 주세요.');
      return {canceled: false as const, assets: mapped, rejectedCount: picked.rejectedCount, overflow: picked.overflow};
    }
  }
  const result = await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:limit!==1,selectionLimit:limit,exif:true});
  if (!result.canceled && result.assets.length > limit) {
    const kept = result.assets.slice(0, limit);
    const extra = result.assets.slice(limit);
    cleanupPickedPhotos(extra);
    return {canceled: false as const, assets: kept, rejectedCount: 0, overflow: extra.length};
  }
  return result;
}

async function detectWebPhotoMime(file:globalThis.File):Promise<'image/jpeg'|'image/png'|null>{
 if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>MAX_PHOTO_BYTES)return null;
 const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
 const isJpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const isPng=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
 if(isJpeg&&(!file.type||file.type==='image/jpeg'||file.type==='image/jpg'))return 'image/jpeg';
 if(isPng&&(!file.type||file.type==='image/png'))return 'image/png';
 return null;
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
