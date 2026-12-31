const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const text=(x,y,size,line,fill='#fff7de')=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-family="Noto Sans CJK SC,sans-serif" font-weight="900" fill="${fill}">${line}</text>`;
const insert=(color,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<g id="wood"><rect width="1920" height="1080" fill="#462a28"/></g>
<g id="receipt"><rect width="1920" height="1080" fill="${color}"/>${body}</g></svg>`;

export function cards(thermos){
  const cup=thermos.slice(thermos.indexOf('<path'),thermos.indexOf('<text'));
  return {
    score_math:insert('#255151',`
      <rect x="64" y="58" width="1792" height="958" rx="42" fill="none" stroke="#dea873" stroke-width="33"/>
      ${text(960,265,126,'茶室外  ·  结算区','#a4dacb')}
      ${text(960,512,164,'押金 200 − 196 = 4')}
      <path d="M241 573Q810 550 1664 578" stroke="#ffefb9" stroke-width="9" fill="none"/>
      ${text(960,778,127,'满 200 减 100','#ffcc63')}
      <ellipse cx="1577" cy="453" rx="111" ry="122" stroke="#ff855e" stroke-width="13" fill="none"/>`),
    top_seller:insert('#952f35',`
      ${repeat(20,i=>`<path transform="rotate(${18*i} 960 468)" d="M960 468L863 -710H1057Z" fill="#bf4b32"/>`)}
      <circle cx="960" cy="455" r="364" fill="#66323b" stroke="#efaa46" stroke-width="34"/>
      <circle cx="960" cy="455" r="322" fill="#ffde8b" stroke="#fff0c2" stroke-width="10"/>
      <g transform="translate(960 444) rotate(-10) scale(3.5) translate(-126 -96)">${cup}</g>
      ${[1,-1].map(x=>`<g transform="translate(960 435) scale(${x} 1)">
       ${repeat(7,i=>`<path transform="rotate(${i*13-39})" d="M430 0Q500 -76 592 -51Q545 5 430 0" fill="#ffd45f"/>`)}
      </g>`).join('')}
      <path d="M284 702H1636L1576 787L1636 870H284L344 787Z" fill="#582537" stroke="#f5bc54" stroke-width="12"/>
      ${text(960,829,119,'本月销售冠军','#ffdf81')}`),
    final_sale:insert('#513733',`
      <rect x="273" y="95" width="1410" height="901" fill="#311e23"/>
      <rect x="255" y="70" width="1410" height="901" fill="#fff4d9"/>
      ${text(960,234,108,'青云球馆  ·  合并结账','#34625a')}
      <path d="M338 297H1582M338 664H1582" stroke="#aa9070" stroke-width="9" stroke-dasharray="28 12"/>
      ${text(960,446,94,'茶室 196  +  保温杯 4','#463134')}
      ${text(960,594,86,'满 200 减 100','#ab4834')}
      ${text(960,850,155,'实付 100 元','#b62929')}`)
  };
}
