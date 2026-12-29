// Side views keep their original rig. These front-shot costume overlays
// preserve blinks, visemes and joint anchors.
export function costume(source,role) {
  if(role==='apprentice'){
    const art=JSON.parse(JSON.stringify(source).replaceAll('#477c7b','#ad4632').replaceAll('#355f63','#793431').replaceAll('#587f7a','#b35539').replaceAll('#648f82','#c15436'));
    const front=art.views.front;
    front.parts.head=front.parts.head.replace('</g></svg>',`
      <path d="M104 45Q144 32 188 43L191 58Q142 48 103 60Z" fill="#b94325" stroke="#5a3526" stroke-width="2"/>
      <path d="M104 53Q145 40 189 51" fill="none" stroke="#efb544" stroke-width="3"/>
      <path d="M136 45L145 34L154 45L145 56Z" fill="#ffcf55" stroke="#814729" stroke-width="2"/>
      <path d="M98 55Q85 67 88 80L97 73L100 86L107 55Z" fill="#bb3927" stroke="#713f29"/>
      <path d="M119 102l5-2m-2 5 6-3m40-2 5 2m-10 0 5 3" stroke="#be7053" stroke-width="2"/>
    </g></svg>`);
    return art;
  }
  const art=structuredClone(source);
  for(const view of Object.values(art.views))
    view.parts.head=view.parts.head.replaceAll('#344545','#eae4cf').replaceAll('#627167','#acaa98');
  art.views.front.parts.head=art.views.front.parts.head.replace('</g></svg>',`
  <path d="M116 108Q116 136 148 159Q181 138 182 108L169 119Q149 148 125 119Z" fill="#eee8d8" stroke="#736751" stroke-width="1.4"/>
  <path d="M123 102l-6 3m7 0-4 4m50-7 7 4m-8 0 4 4M135 75q12-4 25-1" fill="none" stroke="#b17b64" stroke-width="1.5"/>
</g></svg>`);
  return art;
}
