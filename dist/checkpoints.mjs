const databaseName='populous-checkpoints-v4';
const storeName='world';
export const largeCheckpointBytes=1500000;

async function openDatabase(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(databaseName,1);
    let expired=false;
    const timeout=setTimeout(()=>{
      expired=true;
      reject(new Error('Checkpoint storage did not open'));
    },2500);
    request.onupgradeneeded=()=>request.result.createObjectStore(storeName);
    request.onsuccess=()=>{
      clearTimeout(timeout);
      if(expired)request.result.close();
      else resolve(request.result);
    };
    request.onerror=()=>{
      clearTimeout(timeout);
      reject(request.error);
    };
  });
}

async function withStore(mode,operation){
  const db=await openDatabase();
  try{
    return await new Promise((resolve,reject)=>{
      const transaction=db.transaction(storeName,mode);
      const request=operation(transaction.objectStore(storeName));
      const timeout=setTimeout(()=>{
        try{transaction.abort();}catch{/* The transaction may have just finished. */}
        reject(new Error('Checkpoint storage timed out'));
      },mode==='readonly'?2500:10000);
      transaction.oncomplete=()=>{
        clearTimeout(timeout);
        resolve(request?.result);
      };
      transaction.onabort=()=>{
        clearTimeout(timeout);
        reject(transaction.error??new Error('Checkpoint transaction aborted'));
      };
    });
  }finally{db.close();}
}

export async function readLargeCheckpoint(){
  if(typeof indexedDB==='undefined')return null;
  return (await withStore('readonly',store=>store.get('latest')))??null;
}

export async function writeLargeCheckpoint(record,isCurrent){
  return Boolean(await withStore('readwrite',store=>isCurrent()?store.put(record,'latest'):null));
}
