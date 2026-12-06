import {validBackup} from './model.mjs';
// Snapshot adapter: a migration seam for IndexedDB-backed SQLite or a remote API.
// Compare the previously read snapshot before writing to detect other-tab changes.
// localStorage cannot provide atomic cross-tab compare-and-swap; this is best effort.
export class LocalSnapshotStore {
 constructor(storage,key='foodcircle-v1'){this.storage=storage;this.key=key;this.original=null;this.loaded=false}
 load(){const raw=this.storage.getItem(this.key);this.original=raw;this.loaded=true;if(raw===null)return null;const value=JSON.parse(raw);if(!validBackup(value))throw Error('Invalid saved data');return value}
 save(value,{replace=false}={}){if(!validBackup(value))throw Error('Invalid state');if(!this.loaded&&!replace)throw Error('Storage not loaded');if(!replace&&this.storage.getItem(this.key)!==this.original)throw Error('Another tab changed the database. Export your edits before reloading.');const raw=JSON.stringify(value);this.storage.setItem(this.key,raw);this.original=raw;this.loaded=true}
 raw(){return this.storage.getItem(this.key)}
}
