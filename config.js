/* APJML 본조사 설문 설정 - 연구자가 고치는 파일은 이것 하나입니다(배포안내.md 5단계).
 * 이 파일은 공개 저장소에 올라갑니다. 비밀값(현황 비밀값 등)은 여기에 넣지 마십시오.
 */
window.SURVEY_CONFIG = {
  VERSION: 'main-R1.12-v13.3-20261214',
  // 모든 응답의 맨 끝 열에 저장되는 판 정보(빌드가 확인함. 손대지 마십시오)
  FIELDSPEC_VERSION: 'R1.12',
  STIMULUS_VERSION: 'v13.3-R1.12',

  // Apps Script 웹 앱 URL(…/exec). 비어 있으면 본조사 모드는 '준비 중' 안내만 보입니다.
  // N=300(R1.12)용 새 시트에 붙인 새 웹 앱 URL을 넣습니다. 옛 N=500(R1.8) 웹 앱 URL을 다시 쓰지 마십시오.
  ENDPOINT_URL: 'https://script.google.com/macros/s/AKfycbxdFRijjsCGrjIO5--Q3Aq1ruBQVoutu7shu85zHCxqbJjzEp4nfmVm5yB9AyJS-pdp/exec',

  CONTACT_EMAIL: 'joon2452@hansung.kr',

  // §0.3 B-3: 전체 로드 후 최소 노출, 스크롤이 필요한 기기는 끝 도달 필요
  MIN_EXPOSURE_MS: 25000,
  REQUIRE_SCROLL_END: true,

  // 전송: 실패하면 3회 재시도(1.5초·3초·6초 뒤), 한 번에 최대 20초
  RETRIES: 3,
  TIMEOUT_MS: 20000,

  // 허용 기기(§0.3 B-2: QA 결과를 보고 연구자가 확정). 'pc','tablet','mobile' 중에서 고릅니다.
  ALLOWED_DEVICES: ['pc', 'tablet', 'mobile'],

  /* P0 자리표시(FieldSpec R1.12 P0의 대괄호 항목 4곳). value가 null이면 화면에 '[연구자 입력: …]'이 보입니다.
   * confirmed가 모두 true가 되기 전에는 본조사 모드(링크 공개용)가 '준비 중' 안내만 보여 줍니다(시험 모드는 그대로 열림).
   *  - value: ''(빈 문자열)이면 그 대괄호 부분을 지웁니다.
   * v13.3 참고 문서(FieldSpec R1.12·변경대장·원고)에는 아래 값이 아직 없습니다(변경대장 v13.3 '기존 남은 일').
   * 이전 N=500 구현(R1.8)에서 연구자가 정했던 값은 _보고/00_작업보고.md '연구자 할 일'에 후보로 적었습니다.
   */
  P0_FILL: {
    // 연구윤리 심의 줄 끝의 '[현 설문·표본의 적용 범위 IRB 서면 확인 후 확정]'.
    // N=300·R1.12 적용 범위에 대한 IRB 서면 확인을 받으면 value: '' (대괄호 지움), confirmed: true 로 바꿉니다.
    IRB_SCOPE_NOTE: {value: null, confirmed: false},
    // '개인정보 및 자료관리' 끝의 '[접근 권한·폐기 방법: 연구자 확인 후 기입]' 자리에 넣을 문장
    DATA_ACCESS_DISPOSAL: {value: null, confirmed: false},
    // '제출 후 철회 가능 범위와 절차는 [철회 및 문의 절차]를 따릅니다.' 문장 전체를 바꿀 문장(실행 프롬프트 3-3의 초안. 연구자 확인 필요)
    WITHDRAWAL: {value: '제출 전에는 언제든 중단할 수 있으며, 제출된 응답은 식별 정보가 없어 개별 확인·삭제가 어렵습니다.', confirmed: false},
    // '문의' 줄의 '[연구윤리 문의처: 확인 후 기입]' 자리(앞의 ' · ' 는 자동). 전화 자리표시는 R1.12 P0에 없습니다.
    ETHICS_CONTACT: {value: null, confirmed: false}
  },

  /* 사양에 없는 안내 문구(신규 문구, _보고/문구대조표_4-1.md '신규 문구'에 모두 기록) */
  UI_TEXT: {
    next: '다음',
    submit: '제출',
    review_open: '추천 화면 다시 보기',          // §0.3 B-7 문구
    review_close: '설문으로 돌아가기',            // §0.3 B-7 문구
    stim_title: '추천 화면',                      // 화면 낭독기용 이름(화면에는 보이지 않음)
    missing: '응답하지 않은 문항이 있습니다. 모든 문항에 응답해 주십시오.',
    wait: '잠시만 기다려 주십시오.',
    net_error: '연결이 원활하지 않습니다. 잠시 후 다음 버튼을 다시 눌러 주십시오.',
    saving: '응답을 저장하고 있습니다. 잠시만 기다려 주십시오.',
    end_screen: '설문이 종료되었습니다. 관심을 가져 주셔서 감사합니다.',
    closed: '조사가 마감되었습니다. 관심을 가져 주셔서 감사합니다.',
    already: '이미 이 설문에 응답하셨습니다. 참여해 주셔서 감사합니다.',
    not_ready: '설문 준비 중입니다. 잠시 후 다시 접속해 주십시오.',
    device_block: '이 설문은 PC 또는 노트북에서 응답해 주십시오.',
    fail_title: '응답을 자동으로 전송하지 못했습니다.',
    fail_howto: '아래 [결과 복사] 버튼을 누른 뒤, 이메일 본문에 붙여 넣어 {EMAIL} 로 보내 주십시오. 이메일 제목에는 아래 확인 코드를 적어 주십시오.',
    check_code: '확인 코드',
    copy: '결과 복사',
    resend: '다시 전송',
    copied: '복사되었습니다. 이메일 본문에 붙여 넣어 보내 주십시오.',
    copy_failed: '복사하지 못했습니다. 아래 칸의 내용을 모두 선택해 복사해 주십시오.'
  }
};
