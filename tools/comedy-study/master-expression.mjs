/** A disposable performance variant; geometry and installed artwork stay intact. */
export function expressiveMaster(source) {
  const artwork=structuredClone(source);
  for (const view of Object.values(artwork.views)) {
    const happy=view.expressions.excited;
    const brows=happy.match(/<path\b[^>]*data-face-role="brow"[^>]*\/>/g) ?? [];
    let brow=0;
    view.expressions.excited=view.expressions.shock
      .replace(/<path\b[^>]*data-face-role="brow"[^>]*\/>/g, old=>brows[brow++] ?? old)
      .replace(/<(?:circle|ellipse)\b[^>]*data-gaze-pupil="true"[^>]*\/>/g, tag=>{
        if (tag.includes('fill="#f6edce"')) return '';
        const x=Number(tag.match(/\bcx="([^"]+)"/)?.[1]);
        const y=Number(tag.match(/\bcy="([^"]+)"/)?.[1]);
        if (!Number.isFinite(x)||!Number.isFinite(y)) throw new Error('Unrecognized native pupil');
        const points=Array.from({length:8},(_,i)=>{
          const angle=-Math.PI/2+i*Math.PI/4;
          const radius=i%2 ? 1.6 : 5.2;
          return `${(x+Math.cos(angle)*radius).toFixed(2)},${(y+Math.sin(angle)*radius).toFixed(2)}`;
        }).join(' ');
        return `<polygon points="${points}" fill="#d9aa44" stroke="#78552d" stroke-width=".8" data-face-role="eye" data-gaze-pupil="true"/>`;
      });
  }
  return artwork;
}

export function thirtyYears(source) {
  const art=structuredClone(source);
  // Counter-flip only the lettering as the staged master faces left.
  const face=art.views.front.expressions;
  // The motor gesture also writes an expression. The script gives the
  // skeptical look the final word, leaving the hand gesture intact.
  face.skeptical=face.confused
    .replace('M118 71Q128 68 138 77','M115 72Q125 76 140 81')
    .replace('M152 78Q162 68 172 77','M150 81Q165 77 176 72')
    .replaceAll('stroke-width="2" data-face-role="brow"', 'stroke-width="4" data-face-role="brow"')
    .replaceAll('rx="3" ry="3.8"', 'rx="3.6" ry="3.8"');
  art.views.front.emotionMouths.confused=art.views.front.emotionMouths.confused
    .replace('M139 121Q146 122 153 120','M134 118Q144 132 158 117Q146 124 134 118Z')
    .replace('fill="none"', 'fill="#fff3cb"');
  face.confused=face.confused
    .replaceAll('rx="3" ry="3.8" fill="#344545"', 'rx="4" ry="4" fill="#d9aa44" stroke="#78552d" stroke-width="1"')
    .replace('</g></svg>',`
    <g id="thirty-years" fill="#fff3cb" stroke="#55342b" stroke-width="3">
      <circle cx="203" cy="64" r="3"/><circle cx="216" cy="57" r="6"/>
      <rect x="224" y="0" width="160" height="64" rx="26" fill="#783825"/>
      <rect x="223" y="-4" width="160" height="64" rx="26"/>
      <g fill="none" stroke="#ac3323" stroke-width="5" transform="translate(235 11) translate(131 0) scale(-1 1)">
        <path d="M0 17H20M10 7V27 M30 3Q52 -5 51 9Q51 16 40 16Q54 15 53 25Q51 38 29 31"/>
        <ellipse cx="72" cy="17" rx="11" ry="16"/>
        <path d="M103 0L94 12M101 5H128M100 16H126M101 16V26M94 26H131M116 6V35" stroke-width="4"/>
      </g>
    </g>
  </g></svg>`);
  return art;
}

export function inkHold(source) {
  const art=structuredClone(source);
  const {expressions,emotionMouths}=art.views.front;
  expressions.confused=expressions.skeptical=expressions.skeptical
    .replace('<path',`<g id="ink-warning">
      <path d="M111 65Q145 76 179 65L175 94L164 91L152 97L143 91L131 97L115 93Z" fill="#342034" opacity=".52"/>
      <path d="M106 42Q119 47 118 34 M125 35Q121 46 134 47 M133 54Q121 50 121 63 M114 62Q119 51 105 49" fill="none" stroke="#b12523" stroke-width="4"/>
    </g><path`)
    .replaceAll('#424e46','#211626').replaceAll('#f6edce','#fffefa');
  emotionMouths.confused='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 720" width="400" height="720"><g transform="translate(22.4 44.64) scale(1.2)"><path d="M133 123Q146 115 158 123" fill="none" stroke="#42242a" stroke-width="3" stroke-linecap="round" data-face-role="mouth"/></g></svg>';
  return art;
}
