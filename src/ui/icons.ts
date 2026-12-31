const s = (d: string, w = 24) => `<svg viewBox="0 0 ${w} 24" aria-hidden="true" focusable="false">${d}</svg>`;
const L = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
export const icon = {
  left: s(`<path ${L} stroke-width="3.2" d="M19 12H5m6-7-7 7 7 7"/>`), right: s(`<path ${L} stroke-width="3.2" d="M5 12h14m-6-7 7 7-7 7"/>`),
  gas: s(`<path ${L} stroke-width="3" d="m5 13 7-7 7 7M5 20l7-7 7 7"/>`), reverse: s(`<path ${L} stroke-width="3" d="M12 4v15m-6-6 6 6 6-6"/>`),
  brake: s(`<circle ${L} cx="12" cy="12" r="6.5"/><path ${L} d="M12 9v3.2M12 15.4v.1M4.2 5.5a10.5 10.5 0 0 0 0 13M19.800 5.500a10.500 10.500 0 0 1 0 13"/>`),
  horn: s(`<path ${L} d="M3 10v4h3l9 5V5l-9 5zM18.500 9a4.500 4.500 0 0 1 0 6"/>`), camera: s(`<path ${L} d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle ${L} cx="12" cy="12" r="2.800"/>`),
  pause: s(`<path ${L} stroke-width="3.4" d="M8.500 5v14M15.500 5v14"/>`), box: s(`<path ${L} d="M3.500 7.500 12 3.500l8.500 4v9L12 20.500l-8.500-4zM3.500 7.500l8.500 4 8.500-4M12 11.500v9"/>`),
  trust: s(`<path ${L} d="M12 20S3.500 14.800 3.500 9A4.400 4.400 0 0 1 12 7.300 4.400 4.400 0 0 1 20.500 9C20.500 14.800 12 20 12 20z"/>`), straight: s(`<path ${L} stroke-width="3" d="M12 20V5m-6 6 6-6 6 6"/>`),
  turnR: s(`<path ${L} stroke-width="3" d="M6 20v-6a4 4 0 0 1 4-4h9m-5-5 5 5-5 5"/>`), turnL: s(`<path ${L} stroke-width="3" d="M18 20v-6a4 4 0 0 0-4-4H5m5-5-5 5 5 5"/>`), park: s(`<path ${L} stroke-width="3" d="M8 20V4h5a5 5 0 0 1 0 10H8"/>`),
  baby: s(`<path ${L} d="M9 3h6M10 3v3L8 9v11h8V9l-2-3V3M8 13h4M8 16.500h3"/>`), sugar: s(`<path ${L} d="M12 3.500s6 6.500 6 10.700a6 6 0 0 1-12 0C6 10 12 3.500 12 3.500zM9.500 14.500h5M12 12v5"/>`), person: s(`<circle ${L} cx="12" cy="7" r="3.500"/><path ${L} d="M5 20.500c0-4.500 3-7 7-7s7 2.500 7 7"/>`),
  cane: s(`<path ${L} d="M9 21V7.500a3.500 3.500 0 0 1 7 0V9"/>`), rotate: s(`<path ${L} d="M20 12a8 8 0 1 1-2.500-5.800M20 3.500v4h-4"/>`),
  heat: s(`<path ${L} d="M7 21h10M6 17h12M8 13c-2-2 2-3.500 0-6M12 13c-2-2 2-3.500 0-6M16 13c-2-2 2-3.500 0-6"/>`), wave: s(`<path ${L} d="M2.500 9c3-3 5 3 9.500 0s6.500 3 9.500 0M2.500 15.500c3-3 5 3 9.500 0s6.500 3 9.500 0"/>`),
  energy: s(`<path ${L} d="M7 21v-7l-2-4V3l3 5h5l3-5v7l-1.500 4v7M9.500 12.500v.1M13 12.500v.1"/>`),
  fuel: s(`<path ${L} d="M4 20.500V5h9v15.500M3 20.500h11M6.500 8.500h4M13 12h2.500v5a1.800 1.800 0 0 0 3.600 0V9L16.500 6"/>`), nosignal: s(`<path ${L} d="M5 20v-3M10 20v-6M15 20v-2M20 20V9M3.500 3.500l17 17"/>`), diary: s(`<path ${L} d="M6 3.500h13v17H6zM9.500 3.500v17M12.500 8h4M12.500 12h4M4 7.500h3M4 12h3M4 16.500h3"/>`),
  lock: s(`<path ${L} d="M6 11h12v9.500H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11"/>`), check: s(`<path ${L} stroke-width="3" d="m5 12.500 5 5L19.500 7"/>`),
  star: s('<path fill="currentColor" d="m12 2.500 2.900 6.200 6.800.8-5 4.600 1.300 6.700-6-3.400-6 3.400 1.300-6.700-5-4.600 6.800-.8z"/>'),
};
