// The application operates on snapshots. Adapters own persistence and revision checks.
export async function openStoreAdapter(factory){
 const store=await factory();
 const methods=['load','save','raw','importBytes','browse','diagnostics'];
 if(!methods.every(method=>typeof store?.[method]==='function')){
  store?.close?.();
  throw Error('Storage adapter does not implement the FoodCircle snapshot contract');
 }
 return store;
}
