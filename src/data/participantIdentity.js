import {channelKey} from './collectionChannel.js';
export function participantId(){
  let id=localStorage.getItem(channelKey('kotoba-anonymous-participant-v1'));
  if(!id){id=crypto.randomUUID();localStorage.setItem(channelKey('kotoba-anonymous-participant-v1'),id);}
  return id;
}
