/* 수고했어 앨범 · 공통 설정
   - db / apiKey : Firebase 프로젝트(ssongliz-albums) 값. 공개되어도 되는 설정값입니다.
   - credit      : 공유 앨범 맨 끝에 '수고했어 앨범으로 만들었어요' 한 줄을 남길지
   - requireCode : true 로 바꾸면 구매자에게 준 이용 코드를 넣어야 앨범을 만들 수 있습니다
   - codes       : 이용 코드 목록 (requireCode 가 true 일 때만 사용)
*/
window.HA_CONFIG = {
  db: 'https://ssongliz-albums-default-rtdb.asia-southeast1.firebasedatabase.app',
  apiKey: 'AIzaSyCStpI4CYHpmQpfYSLn4pNm6Kh-Gyb5YVs',
  credit: true,
  requireCode: false,
  codes: []
};
