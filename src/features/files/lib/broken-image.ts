/** 화면이 준비되기 전에 난 이미지 오류는 onError 로 오지 않는다. ref 에서 이미 깨진 이미지를 찾아낸다 */
export const isBrokenImage = (img: HTMLImageElement | null): boolean =>
  !!img?.getAttribute('src') && img.complete && img.naturalWidth === 0;
