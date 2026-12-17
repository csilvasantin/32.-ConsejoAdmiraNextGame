/** GIF 32×16 del gemelo de la taza. Paleta RGB332. Reiniciar antes de
 * alcanzar 512 entradas mantiene los códigos LZW en nueve bits. */
export function gifTaza(fotogramas) {
  if(!Array.isArray(fotogramas)||!fotogramas.length||fotogramas.length>56)throw Error("Fotogramas no válidos");
  const b=[...new TextEncoder().encode("GIF89a"),32,0,16,0,247,0,0];
  for(let i=0;i<256;i++) b.push(Math.round((i>>5)*255/7),Math.round((i>>2&7)*255/7),(i&3)*85);
  b.push(33,255,11,...new TextEncoder().encode("NETSCAPE2.0"),3,1,0,0,0);
  for(const pix of fotogramas) {
    if(pix.length!==512)throw Error("Se necesitan 32 × 16 píxeles");
    b.push(33,249,4,4,15,0,0,0,44,0,0,0,0,32,0,16,0,0,8);
    const bytes=[];
    let resto=0,n=0;
    function emitir(v) {
      resto|=v<<n;n+=9;
      while(n>=8){bytes.push(resto&255);resto>>>=8;n-=8;}
    }
    for(let i=0;i<512;i++){if(i%240===0)emitir(256);emitir(pix[i]);}
    emitir(257);
    if(n)bytes.push(resto);
    for(let i=0;i<bytes.length;i+=255){
      const bloque=bytes.slice(i,i+255);b.push(bloque.length,...bloque);
    }
    b.push(0);
  }
  return new Uint8Array([...b,59]);
}

const textos=[
  ["MUSIC","BEST OF 1988"],["MAVIS Y JOHNNY","HOTEL TRANSYLVANIA"],
  ["LENNY KRAVITZ","MR. CAB DRIVER"],["MUSIC","BEST OF 1993"],["MUSIC","BEST OF 1995"]
];
// Cada dígito representa los tres puntos de una fila.
const fuente={A:"25755",B:"65656",C:"34443",D:"65556",E:"74647",F:"74644",G:"34553",H:"55755",I:"72227",
 J:"11152",K:"55655",L:"44447",M:"57755",N:"57775",O:"25552",P:"65644",Q:"25573",R:"65655",S:"34216",
 T:"72222",U:"55557",V:"55552",W:"55775",X:"55255",Y:"55222",Z:"71247",1:"26227",3:"61216",5:"74616",8:"25252",9:"25712",".":"00002"};
export function textoTaza(i) {
  const lineas=textos[i], pasos=Math.max(0,Math.max(...lineas.map(s=>s.length))*4-32);
  return Array.from({length:Math.min(56,pasos+12)},(_,t)=>{
    const pixels=new Uint8Array(512);
    lineas.forEach((s,fila)=>{
      const inicio=s.length>8?-Math.max(0,Math.min(s.length*4-32,t-5)):Math.floor((33-s.length*4)/2);
      [...s].forEach((letra,k)=>{
        const bits=fuente[letra];
        if(!bits)return;
        for(let y=0;y<5;y++)for(let x=0;x<3;x++){
          const col=inicio+4*k+x;
          if(col>=0&&col<32 && (Number(bits[y])&(4>>x)))pixels[(2+7*fila+y)*32+col]=fila?253:63;
        }
      });
    });
    return pixels;
  });
}
export function colores(rgba) {
  return Uint8Array.from({length:512},(_,i)=>(rgba[i*4]&224)|(rgba[i*4+1]>>3&28)|(rgba[i*4+2]>>6));
}
