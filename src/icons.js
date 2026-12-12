const paths={
  orbit:'<circle cx="12" cy="12" r="7.5"/><ellipse cx="12" cy="12" rx="11.8" ry="3.8" transform="rotate(-36 12 12)"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/>',
  pulse:'<path d="M1 12h5l4-9 4 18 4-9h5"/>',
  heart:'<path d="M20.6 5.8a5.5 5.5 0 0 0-8 0l-.6.7-.6-.7a5.5 5.5 0 0 0-8 7.6L12 21l8.6-7.6a5.5 5.5 0 0 0 0-7.6Z"/>',
  smile:'<circle cx="12" cy="12" r="9.3"/><path d="M8 14a4.6 4.6 0 0 0 8 0M9 9v1m6-1v1"/>',
  photos:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  photo:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="m21 15-5-5L5 21"/>',
  stats:'<path d="M4 20v-6m5 6V5m6 15V9m5 11V3"/>',
  trophy:'<path d="M6 3h12v5c0 5-2 8-6 8s-6-3-6-8zm6 13v5m-5 0h10M6 5H2q0 7 5 7m11-7h4q0 7-5 7"/>',
  post:'<path d="M6 18a9.3 9.3 0 1 1 4 2.3L3 22z"/><path d="M8 9h8m-8 4h5"/>',
  star:'<path d="m12 2 3.1 6.45 7.1 1.02-5.14 4.94 1.26 7L12 18.1l-6.32 3.31 1.26-7L1.8 9.47l7.1-1.02Z"/>',
  clock:'<circle cx="12" cy="12" r="9.3"/><path d="M12 6v6l4 2"/>',
  circle:'<circle cx="12" cy="12" r="9.3"/><path d="M12 11v5m0-9v.5"/>',
  expand:'<path d="M8.5 3H3v5.5M15.5 3H21v5.5M3 15.5V21h5.5M21 15.5V21h-5.5"/>',
  collapse:'<path d="M3 8.5h5.5V3m7 0v5.5H21M8.5 21v-5.5H3m18 0h-5.5V21"/>',
  next:'<path d="m9 5 7 7-7 7"/>',prev:'<path d="m15 5-7 7 7 7"/>',
  play:'<path fill="currentColor" stroke-width="1.5" d="M6 3.8v16.4L20 12Z"/>',
  pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  more:'<path d="M5 19 19 5M6 5h13v13"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',
  send:'<path fill="currentColor" stroke="none" d="M21.93 3.44c.56.24.62.91.51 1.59l-3.32 15.5c-.21 1.06-.87 1.26-1.74.76l-5.24-3.86-2.52 2.43c-.29.28-.54.53-1.09.53l.37-5.33 9.71-8.77c.42-.38-.1-.59-.66-.24L5.98 13.63.84 12.02C-.28 11.67-.3 10.9 1.09 10.36L21.06 3.5q.51-.2.87-.06Z"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  prevtrack:'<path d="M5 5v14M19 4 8 12l11 8Z" fill="currentColor"/>',
  nexttrack:'<path d="M19 5v14M5 4l11 8-11 8Z" fill="currentColor"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.4M3 12h.4M3 19h.4"/>',
  random:'<path d="M3 6h3q3 0 6 6t6 6h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3"/>'
}
export function icon(name,size=18){
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths[name]}</svg>`
}
export const emoji = e => e==='👋' ? '<img class="hand" alt="👋" src="./public/media/hand.webp">' : e
export const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const wordmark=`<svg class="wordmark" viewBox="0 0 240 37" fill="currentColor" aria-label="FAKEBOYS/1" role="img">
 <g transform="translate(9 5) skewX(-16)">
 <path d="M0 0H25V7H9V11H22V17H9V27H0Z"/>
 <path fill-rule="evenodd" d="M17 27 29 0H42L46 27H37L36.5 22H28L26 27ZM30 16H36L35 6Z"/>
 <path d="M48 0H57V10L66 0H77L64 13 73 27H62L57 17V27H48Z"/>
 <path d="M76 0H100V6.5H85V10.5H99V16.5H85V20.5H100V27H76Z"/>
 <path fill-rule="evenodd" d="M102 0H122Q129 0 129 6V8Q129 12 125 13Q130 14 130 19V20Q130 27 122 27H102ZM111 6V11H118Q120 11 120 8.5T118 6ZM111 16V21H119Q121 21 121 18.5T119 16Z"/>
 <path fill-rule="evenodd" d="M143 -.5H151Q161 -.5 161 9V18Q161 27.5 151 27.5H142Q132 27.5 132 18V9Q132 -.5 143 -.5ZM144 6.4Q141 6.4 141 10V17Q141 20.6 144 20.6H149Q152 20.6 152 17V10Q152 6.4 149 6.4Z"/>
 <path d="M159 0H169.5L174 10 179 0H189L178 17V27H169V17Z"/>
 <path d="M197 0H215L214 7H198Q196 7 196 8.5Q196 10 199 10L207 11Q215 12 215 18V20Q215 27 205 27H186V20H203Q206 20 206 18.5Q206 17 203 17L195 16Q187 15 187 9V7Q187 0 197 0Z"/>
 </g>
 <path d="M228 2h3l-13 32h-3zM235 6l5-2-7 28h-5l5-21-4 1 1-4z" fill="var(--mint)"/>
</svg>`
