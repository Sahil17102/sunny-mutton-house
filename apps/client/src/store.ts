import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';
export type CartLine = { id: string; name: string; price: number; image: string; qty: number; note?: string };
const cart = createSlice({name:'cart',initialState:{items:[] as CartLine[]},reducers:{add:(s,a:PayloadAction<Omit<CartLine,'qty'>>)=>{const x=s.items.find(i=>i.id===a.payload.id);if(x)x.qty++;else s.items.push({...a.payload,qty:1})},increment:(s,a:PayloadAction<string>)=>{const x=s.items.find(i=>i.id===a.payload);if(x)x.qty++},decrement:(s,a:PayloadAction<string>)=>{const x=s.items.find(i=>i.id===a.payload);if(x){x.qty--;if(x.qty<=0)s.items=s.items.filter(i=>i.id!==x.id)}},clear:(s)=>{s.items=[]}}});
export const {add,increment,decrement,clear}=cart.actions;
export const store=configureStore({reducer:{cart:cart.reducer}});
export type RootState=ReturnType<typeof store.getState>;
