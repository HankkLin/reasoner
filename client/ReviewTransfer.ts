import {createContext} from "react";

// Transfers happen inside this tab. A document must never be serialized into
// a location, history entry, storage key or browser event.
export type Transfer={file?:File;text:string;question:string};
export const ReviewTransfer=createContext<{
  open:(source:Transfer)=>void;
  visited:boolean;
}|null>(null);
