// 常用口语库
// 加句子：往对应场景的 sentences 里追加一条，字段 ko / roman / cn 必填，tip 可选
window.VOCAB_PHRASES = [
  {
    "scene": "问候寒暄",
    "sentences": [
      { "ko": "안녕하세요.", "roman": "annyeonghaseyo", "cn": "你好。" },
      { "ko": "안녕하십니까?", "roman": "annyeonghasimnikka", "cn": "您好。（正式场合）", "tip": "对长辈、上司、初次见面的人用这句，比对朋友说的 안녕하세요 更正式。" },
      { "ko": "만나서 반갑습니다.", "roman": "mannaseo bangapseumnida", "cn": "很高兴见到你。" },
      { "ko": "오랜만이에요.", "roman": "oraenmanieyo", "cn": "好久不见。" },
      { "ko": "잘 지내셨어요?", "roman": "jal jinaesyeosseoyo", "cn": "过得好吗？" },
      { "ko": "덕분에 잘 지냈어요.", "roman": "deokbune jal jinaesseoyo", "cn": "托您的福，过得很好。" },
      { "ko": "또 뵙겠습니다.", "roman": "tto boepgetseumnida", "cn": "下次再见。" },
      { "ko": "좋은 하루 보내세요.", "roman": "joeun haru bonaeseyo", "cn": "祝你今天愉快。" }
    ]
  },
  {
    "scene": "自我介绍",
    "sentences": [
      { "ko": "제 이름은 왕밍입니다.", "roman": "je ireumeun wangmingimnida", "cn": "我叫王明。", "tip": "○○ 换成自己的名字，说姓名时一般用「汉字音 + 입니다」。" },
      { "ko": "저는 중국에서 왔어요.", "roman": "jeoneun jungugeseo wasseoyo", "cn": "我从中国来的。" },
      { "ko": "한국어를 배우고 있어요.", "roman": "hangugeoreul baeugo isseoyo", "cn": "我在学韩语。" },
      { "ko": "저는 학생이에요.", "roman": "jeoneun haksaengieyo", "cn": "我是学生。" },
      { "ko": "저는 회사원입니다.", "roman": "jeoneun hoesawonimnida", "cn": "我是公司职员。" },
      { "ko": "취미는 영화 보기예요.", "roman": "chwimineun yeonghwa bogieyo", "cn": "爱好是看电影。" },
      { "ko": "잘 부탁드립니다.", "roman": "jal butakdeurimnida", "cn": "请多关照。" },
      { "ko": "반갑습니다.", "roman": "bangapseumnida", "cn": "认识你很高兴。" }
    ]
  },
  {
    "scene": "餐厅点餐",
    "sentences": [
      { "ko": "메뉴 좀 주세요.", "roman": "menyu jom juseyo", "cn": "请给我菜单。" },
      { "ko": "뭐가 맛있어요?", "roman": "mwoga masisseoyo", "cn": "哪个好吃？" },
      { "ko": "이거 하나 주세요.", "roman": "igeo hana juseyo", "cn": "请给我来一个这个。", "tip": "指着菜单说这句就行，最实用的一句。" },
      { "ko": "김치찌개 두 개 주세요.", "roman": "kimchijjigae du gae juseyo", "cn": "请来两份泡菜汤。" },
      { "ko": "덜 맵게 해 주세요.", "roman": "deol maepge hae juseyo", "cn": "请做得不太辣。" },
      { "ko": "물 좀 주세요.", "roman": "mul jom juseyo", "cn": "请给我点水。" },
      { "ko": "계산해 주세요.", "roman": "gyesanhae juseyo", "cn": "请结账。" },
      { "ko": "잘 먹었습니다.", "roman": "jal meogeotseumnida", "cn": "我吃好了。", "tip": "吃完离店时的礼貌用语，韩餐店里说这句很加分。" }
    ]
  },
  {
    "scene": "购物",
    "sentences": [
      { "ko": "이거 얼마예요?", "roman": "igeo eolmayeyo", "cn": "这个多少钱？" },
      { "ko": "좀 깎아 주세요.", "roman": "jom kkakka juseyo", "cn": "便宜一点吧。", "tip": "东大门、南大门这类市场可以讲价，商场和连锁店不行。" },
      { "ko": "다른 색 있어요?", "roman": "dareun saek isseoyo", "cn": "有别的颜色吗？" },
      { "ko": "이거 입어 봐도 돼요?", "roman": "igeo ibeobwado dwaeyo", "cn": "可以试穿这个吗？" },
      { "ko": "카드로 계산할게요.", "roman": "kadeuro gyesanhalgeyo", "cn": "我刷卡。" },
      { "ko": "봉투 하나 주세요.", "roman": "bongtu hana juseyo", "cn": "请给我一个袋子。" },
      { "ko": "사이즈가 안 맞아요.", "roman": "saijeuga an majayo", "cn": "尺码不合适。" },
      { "ko": "좀 더 큰 걸로 주세요.", "roman": "jom deo keun geollo juseyo", "cn": "请给我大一号的。" }
    ]
  },
  {
    "scene": "交通问路",
    "sentences": [
      { "ko": "지하철역이 어디예요?", "roman": "jihacheollyeogi eodiyeyo", "cn": "地铁站在哪里？" },
      { "ko": "여기서 어떻게 가요?", "roman": "yeogiseo eotteoke gayo", "cn": "从这里怎么走？" },
      { "ko": "걸어서 얼마나 걸려요?", "roman": "georeoseo eolmana geollyeoyo", "cn": "走路要多久？" },
      { "ko": "버스 몇 번 타요?", "roman": "beoseu myeot beon tayo", "cn": "坐几路公交车？" },
      { "ko": "이 주소로 가 주세요.", "roman": "i jusero ga juseyo", "cn": "请去这个地址。", "tip": "打车时把地址写成韩文给司机看，再配这句。" },
      { "ko": "여기서 세워 주세요.", "roman": "yeogiseo sewo juseyo", "cn": "请在这里停车。" },
      { "ko": "길을 잃었어요.", "roman": "gireul irheosseoyo", "cn": "我迷路了。" },
      { "ko": "지도로 보여 주세요.", "roman": "jidoro boyeo juseyo", "cn": "请在地图上指给我看。" }
    ]
  },
  {
    "scene": "求助与道歉",
    "sentences": [
      { "ko": "죄송합니다.", "roman": "joesonghamnida", "cn": "对不起。" },
      { "ko": "괜찮아요.", "roman": "gwaenchanayo", "cn": "没关系；没事。" },
      { "ko": "도와주세요.", "roman": "dowajuseyo", "cn": "请帮帮我。" },
      { "ko": "다시 한 번 말해 주세요.", "roman": "dasi han beon malhae juseyo", "cn": "请再说一遍。" },
      { "ko": "천천히 말해 주세요.", "roman": "cheoncheonhi malhae juseyo", "cn": "请说慢一点。" },
      { "ko": "한국어를 못해요.", "roman": "hangugeoreul mothaeyo", "cn": "我不会韩语。" },
      { "ko": "영어 할 수 있어요?", "roman": "yeongeo hal su isseoyo", "cn": "会说英语吗？" },
      { "ko": "화장실이 어디예요?", "roman": "hwajangsiri eodiyeyo", "cn": "洗手间在哪里？" }
    ]
  }
];
