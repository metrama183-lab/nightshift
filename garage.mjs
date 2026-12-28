export const fleet={
  car:[
    {name:'Vela GT',color:0x215783,cost:0,power:1},
    {name:'Scatto RS',color:0xb71924,cost:600,power:1.13},
    {name:'Falco V8',color:0xe49a16,cost:1400,power:1.25}
  ],
  jet:[
    {name:'Kestrel',color:0xb3bdca,cost:0,power:1},
    {name:'Merlin S',color:0x283950,cost:650,power:1.09},
    {name:'Peregrine',color:0xe2b540,cost:1350,power:1.17}
  ],
  boat:[
    {name:'Marina 24',color:0xf2e7d2,cost:0,power:1},
    {name:'Riva Sport',color:0x108389,cost:500,power:1.12},
    {name:'Corsaro 38',color:0xcd3423,cost:1200,power:1.22}
  ]
}
const key='nightshift.garage.v1'
export function garage(storage){
  let saved
  try{saved=JSON.parse(storage?.getItem(key))}catch{}
  const credits=Number.isSafeInteger(saved?.credits)&&saved.credits>=0?saved.credits:0
  const data={credits,owned:['car0','boat0','jet0'],car:0,boat:0,jet:0}
  for(const mode of Object.keys(fleet)){
    fleet[mode].forEach((item,i)=>{
      if(item.cost&&saved?.owned?.includes(mode+i))data.owned.push(mode+i)
    })
    if(fleet[mode][saved?.[mode]]&&data.owned.includes(mode+saved[mode]))data[mode]=Number(saved[mode])
  }
  function persist(){
    try{storage?.setItem(key,JSON.stringify(data))}catch{}
  }
  return {
    data,
    earn(value){
      if(!Number.isSafeInteger(value)||value<=0)return
      data.credits+=value
      persist()
    },
    equip(mode,i){
      const item=fleet[mode]?.[i]
      if(!item)return false
      if(!data.owned.includes(mode+i)){
        if(data.credits<item.cost)return false
        data.credits-=item.cost
        data.owned.push(mode+i)
      }
      data[mode]=i
      persist()
      return true
    }
  }
}
