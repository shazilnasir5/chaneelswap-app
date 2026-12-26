"use client";
const COINS: Record<string,{bg:string;sym:string}> = {
  BTC:{bg:"#F7931A",sym:"₿"}, USDT:{bg:"#26A17B",sym:"₮"}, USDC:{bg:"#2775CA",sym:"$"},
  ETH:{bg:"#627EEA",sym:"Ξ"}, LTC:{bg:"#345D9D",sym:"Ł"}, TRX:{bg:"#EB0029",sym:"T"},
  XMR:{bg:"#FF6600",sym:"M"}, SOL:{bg:"#9945FF",sym:"◎"}, BNB:{bg:"#F0B90B",sym:"◆"}, XRP:{bg:"#23292F",sym:"✕"},
};
export const COIN_CODES = Object.keys(COINS);
export default function CoinIcon({coin,size=22}:{coin:string;size?:number}) {
  const c = COINS[coin.toUpperCase()];
  if (!c) return null;
  return (
    <span aria-hidden="true" style={{background:c.bg,width:size,height:size,fontSize:size*0.58}}
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold leading-none text-white">{c.sym}</span>
  );
}
