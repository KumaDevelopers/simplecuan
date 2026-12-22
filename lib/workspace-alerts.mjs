// Keep read and notified state separate. A dismissed toast never marks a menu read.
export function reconcile(previous,items,opened,initialUpdate=false){
 const ids=[...new Set(items.map(item=>item.id))];
 const known=new Set(previous?.known??[]);
 const fresh=ids.filter(id=>!known.has(id));
 const unread=new Set(previous?.unread??[]);
 if(previous||initialUpdate)for(const id of fresh)unread.add(id);
 const state={known:[...new Set([...ids,...known])].slice(0,1000),unread:opened?[]:ids.filter(id=>unread.has(id))};
 return {state,fresh:previous||initialUpdate?fresh:[]};
}
