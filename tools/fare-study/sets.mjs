const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const frame=(bg,content,drift='')=>`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" font-family="Noto Sans CJK SC,sans-serif" text-anchor="middle" font-weight="900">
<g id="wood"><rect width="1920" height="1080" fill="#342339"/></g>
<g id="page"><rect width="1920" height="1080" fill="${bg}"/>${content}</g>
${drift?'<g id="drift">'+drift+'</g>':''}</svg>`;
const label=(x,y,size,text,color='#492638')=>`<text text-anchor="middle" font-weight="900" font-family="Noto Sans CJK SC,sans-serif" x="${x}" y="${y}" font-size="${size}" fill="${color}">${text}</text>`;
const bowl=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})" stroke="#482737" stroke-width="12">
<ellipse cy="208" rx="284" ry="37" fill="#412132" opacity=".4"/>
<path d="M-340 0Q-288 238 0 220Q288 238 340 0" fill="#f8edcf"/>
<path d="M-305 83Q0 220 305 83" fill="none" stroke="#34678a" stroke-width="33"/>
<ellipse rx="340" ry="99" fill="#fff6df"/><ellipse rx="300" ry="76" fill="#e9ae5e" stroke="#b26743"/>
${repeat(5,i=>`<g transform="translate(${[-138,45,152,-75,63][i]} ${[-42,-52,-12,0,25][i]}) rotate(${i%2?12:-15})">
<path d="M-102 0Q-83 -54 -52 -51L-41 -75L-20 -65L4 -88L26 -66L50 -76L68 -48Q91 -45 101 0Q0 35 -102 0" fill="#fff1ca" stroke-width="8"/>
<path d="M-60 -9Q0 -65 60 -9" stroke="#e5b376" fill="none"/></g>`)}
<path d="M-166 22l33 7m136 -8l23 12m134 -48l28 -12m-229 -41l-28 10" stroke="#54824f" stroke-width="17"/></g>`;
const paper=(content)=>frame('#633543',`
${repeat(10,i=>`<path d="M0 ${i*126}h1920" stroke="#442339" stroke-width="9"/>`)}
<g transform="rotate(-3 960 480)">
<rect x="262" y="133" width="1440" height="761" fill="#321c2c"/>
<rect x="240" y="110" width="1440" height="761" fill="#ffe9ba"/>
<rect x="276" y="146" width="1368" height="689" fill="none" stroke="#bf854c" stroke-width="6"/>
${content}</g>`);
export const inserts={
  last_ferry:frame('#ffc388',`
<circle cx="1335" cy="340" r="192" fill="#fff2b0"/>
<path d="M0 330L300 78L1100 598L1720 230L1920 325V678H0" fill="#bd7470"/>
<path d="M0 350L350 315L1020 630L1920 410V700H0" fill="#705065"/>
<rect y="639" width="1920" height="441" fill="#457788"/>
${repeat(21,i=>`<path d="M${i*479%1840} ${650+i*19}h${65+i*6}" stroke="#adc4bd" stroke-width="8"/>`)}
<path d="M397 0V1080" stroke="#431f32" stroke-width="80"/>
<rect x="70" y="191" width="745" height="392" rx="26" fill="#952f39" stroke="#482137" stroke-width="26"/>
${label(443,362,124,'除夕末班船','#ffeca8')}${label(443,511,93,'每位二两','#fff1d7')}`,
`<g stroke="#382137" stroke-width="19"><path d="M1340 740V121" /><path d="M1355 139Q1670 246 1600 523L1332 575Z" fill="#ffebbc"/>
<path d="M1345 297L1546 262M1338 442L1612 390" stroke="#b27059" stroke-width="11"/>
<path d="M941 732V608Q1075 377 1212 608V733" fill="#a45442"/>
<path d="M835 657Q1192 719 1745 631L1590 778H990Z" fill="#693448"/>
<path d="M919 705H1638" stroke="#e8a55a"/></g>`),
  dumplings:frame('#994345',`<circle cx="960" cy="490" r="462" fill="#ce6348"/><path d="M0 598H1920V1080H0" fill="#703545"/>${bowl(960,553,1.38)}`,
    repeat(3,i=>`<path d="M${766+i*186} 373q-68 -51 0 -113t0 -142" stroke="#fff7da" opacity=".7" stroke-width="26" fill="none" stroke-linecap="round"/>`)),
  duty_rule:paper(label(960,319,100,'执 律 堂 · 当 值 令','#aa3530')+label(960,537,139,'当班睡觉  罚银二两')+label(960,735,125,'谁抓到，赏给谁','#a9292b')),
  fare_slip:paper(label(960,343,129,'当值罚单')+label(919,556,112,'师父打盹  罚二两')+label(805,755,121,'领赏人  小满')+
    `<g transform="rotate(12 1420 711)"><rect x="1270" y="620" width="303" height="153" stroke="#c32727" stroke-width="14" fill="none"/>${label(1420,738,117,'已付','#c32727')}</g>`),
  invite:paper(label(960,345,104,'今年带你师父一起回来')+label(960,504,100,'饺子包了三碗。    娘','#983346')+repeat(3,i=>bowl(557+i*407,667,.52))),
  closed_door:frame('#343454',`<rect x="322" width="1276" height="1080" fill="#853741"/>
${repeat(9,i=>`<path d="M${320+160*i} 0v1080" stroke="#502339" stroke-width="13"/>`)}
<path d="M960 0V1080M295 0V1080M1625 0V1080" stroke="#331e35" stroke-width="39"/>
<rect x="494" y="67" width="932" height="320" fill="#3d2434" stroke="#e09a50" stroke-width="14"/>
${label(960,226,141,'掌门值房','#ffcf76')}${label(960,342,80,'今夜当值','#ffedcf')}
${[795,1125].map(x=>`<circle cx="${x}" cy="576" r="97" fill="#c17b47" stroke="#542737" stroke-width="16"/><circle cx="${x}" cy="673" r="88" fill="none" stroke="#ffc96d" stroke-width="29"/>`).join('')}`,
    repeat(60,i=>`<circle cx="${(i*919)%2059-48}" cy="${i*317%1080}" r="${i%7+2}" fill="white" opacity=".6"/>`))
};
