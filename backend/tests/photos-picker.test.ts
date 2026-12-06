import {beforeEach,expect,test,vi} from 'vitest';

const {platform,library,document,info,size,remove,exists,copy,bytes,uuid,chooser}=vi.hoisted(()=>({
  platform:{OS:'android'},library:vi.fn(),document:vi.fn(),info:vi.fn(),size:vi.fn(),remove:vi.fn(),exists:vi.fn(),copy:vi.fn(),bytes:vi.fn(),uuid:vi.fn(),chooser:vi.fn(),
}));
vi.mock('../../frontend/node_modules/expo-crypto',()=>({randomUUID:uuid}));
vi.mock('../../frontend/node_modules/expo-file-system/legacy',()=>({copyAsync:({from,to}:{from:string;to:string})=>copy(from,to)}));
vi.mock('../../frontend/node_modules/react-native',()=>({Platform:platform,Image:{getSize:size}}));
vi.mock('../../frontend/node_modules/expo-image-picker',()=>({launchImageLibraryAsync:library}));
vi.mock('../../frontend/node_modules/expo-document-picker',()=>({getDocumentAsync:document}));
vi.mock('../../frontend/node_modules/expo-media-library',()=>({getAssetInfoAsync:info}));
vi.mock('../../frontend/node_modules/expo-image-manipulator',()=>({}));
vi.mock('../../frontend/src/photoChooser',()=>({getPhotoChooser:chooser}));
vi.mock('../../frontend/node_modules/expo-file-system',()=>({
  Paths:{cache:{uri:'file:///app/cache/'}},
  File:class {
    uri:string;
    constructor(first:string|{uri:string},...parts:string[]) {this.uri=typeof first==='string'?first:first.uri;for(const part of parts)this.uri=this.uri.replace(/\/$/,'')+'/'+part;}
    get exists(){return exists(this.uri);}
    get size(){return bytes(this.uri);}
    delete(){remove(this.uri);}
  },
}));
import * as photos from '../../frontend/src/photos';

beforeEach(()=>{
  vi.resetAllMocks();platform.OS='android';
  chooser.mockReturnValue(null);
  library.mockResolvedValue({canceled:true,assets:null});
  document.mockResolvedValue({canceled:true,assets:null});
  size.mockImplementation((_uri:string,success?: (width:number,height:number)=>void)=>{success?.(2400,1600);return Promise.resolve({width:2400,height:1600});});exists.mockReturnValue(true);
  bytes.mockReturnValue(123);let id=0;uuid.mockImplementation(()=>`photo-${++id}`);
});

test('TC-PHOTO-CHOOSER-01: Android uses native app chooser once without MediaLibrary or legacy ImagePicker',async()=>{
  const pickImages=vi.fn().mockResolvedValue({
    canceled:false,
    assets:[{uri:'file:///app/cache/pick-1.jpg',fileName:'trip.jpg',fileSize:1234,mimeType:'image/jpeg',width:2400,height:1600}],
    rejectedCount:0,overflow:0,
  });
  chooser.mockReturnValue({pickImages});
  const result=await photos.pickPhotos(false,'system',5);
  expect(pickImages).toHaveBeenCalledWith(5,'사진 선택');
  expect(result).toEqual({
    canceled:false,
    assets:[{uri:'file:///app/cache/pick-1.jpg',fileName:'trip.jpg',fileSize:1234,mimeType:'image/jpeg',width:2400,height:1600,type:'image',assetId:null,exif:null}],
    rejectedCount:0,overflow:0,
  });
  expect(library).not.toHaveBeenCalled();expect(document).not.toHaveBeenCalled();expect(info).not.toHaveBeenCalled();
});

test('Android native chooser handles cancellation, overflow at 20-limit cleanup, and empty valid picks',async()=>{
  const pickImages=vi.fn();chooser.mockReturnValue({pickImages});
  pickImages.mockResolvedValueOnce({canceled:true,assets:[],rejectedCount:0,overflow:0});
  expect(await photos.pickPhotos(false,'system',20)).toEqual({canceled:true,assets:null});

  pickImages.mockResolvedValueOnce({
    canceled:false,
    assets:Array.from({length:20},(_,i)=>({uri:`file:///app/cache/pick-${i}.jpg`,fileName:`${i}.jpg`,fileSize:10,mimeType:'image/jpeg',width:10,height:10})),
    rejectedCount:0,overflow:1,
  });
  await expect(photos.pickPhotos(false,'system',20)).rejects.toThrow('20');
  expect(remove).toHaveBeenCalledTimes(20);

  pickImages.mockResolvedValueOnce({canceled:false,assets:[],rejectedCount:1,overflow:0});
  await expect(photos.pickPhotos(false,'system',5)).rejects.toThrow('사진');
});

test('Android fallback (without native chooser) and iOS use modern ImagePicker without legacy flag',async()=>{
  const result={canceled:false,assets:[{uri:'file:///app/cache/cloud.jpg',width:2,height:3,assetId:null,exif:{}}]};
  library.mockResolvedValue(result);
  expect(await photos.pickPhotos(false,'system',20)).toEqual(result);
  expect(library).toHaveBeenCalledWith({mediaTypes:['images'],allowsMultipleSelection:true,selectionLimit:20,exif:true});
  expect(library.mock.calls[0][0]).not.toHaveProperty('legacy');
  platform.OS='ios';
  await photos.pickPhotos(true,'system',1);
  expect(library).toHaveBeenLastCalledWith({mediaTypes:['images'],allowsMultipleSelection:false,selectionLimit:1,exif:true});
});

test('system picker rejects providers returning more than 20 photos and releases cache copies',async()=>{
  library.mockResolvedValue({canceled:false,assets:Array.from({length:21},(_,i)=>({uri:`file:///app/cache/${i}.jpg`,width:2,height:3}))});
  await expect(photos.pickPhotos(false)).rejects.toThrow('20');
  expect(remove).toHaveBeenCalledTimes(21);
});

test('cleanup deletes only app cache files and ignores non-cache or missing URIs',()=>{
  exists.mockImplementation(uri=>uri!=='file:///app/cache/missing.jpg');
  photos.cleanupPickedPhotos([
    {uri:'file:///app/cache/a.jpg'},
    {uri:'file:///app/cache/missing.jpg'},
    {uri:'file:///outside/b.jpg'},
    {uri:'content://media/external/images/1'},
  ]);
  expect(remove.mock.calls).toEqual([['file:///app/cache/a.jpg']]);
});
