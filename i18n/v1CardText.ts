import type { Language } from '../contexts/LanguageContext';

type Foreign = Exclude<Language, 'zh'>;
type Names = Record<Foreign, string>;

// 外語結果卡用的甜點、系列、色調與飲品名稱。中文名仍會一起顯示，方便客人對照店內菜單。
const FOOD_NAMES: Record<string, Names> = {
  北海道經典巴斯克: { en: 'Classic Hokkaido Basque Cheesecake', ja: '北海道クラシックバスクチーズケーキ', ko: '홋카이도 클래식 바스크 치즈케이크' },
  檸檬巴斯克: { en: 'Lemon Basque Cheesecake', ja: 'レモンバスクチーズケーキ', ko: '레몬 바스크 치즈케이크' },
  鹹蛋黃巴斯克: { en: 'Salted Egg Yolk Basque Cheesecake', ja: '塩漬け卵黄のバスクチーズケーキ', ko: '솔티드 에그 바스크 치즈케이크' },
  檸檬柚子千層蛋糕: { en: 'Lemon Yuzu Mille Crepe', ja: 'レモン柚子ミルクレープ', ko: '레몬 유자 밀크레이프' },
  蜜香紅茶千層: { en: 'Honey-Scented Black Tea Mille Crepe', ja: '蜜香紅茶のミルクレープ', ko: '밀향 홍차 밀크레이프' },
  十勝水果派對千層: { en: 'Tokachi Fruit Party Mille Crepe', ja: '十勝フルーツパーティーミルクレープ', ko: '도카치 과일 파티 밀크레이프' },
  經典十勝原味千層: { en: 'Classic Tokachi Mille Crepe', ja: '十勝クラシックミルクレープ', ko: '클래식 도카치 밀크레이프' },
  巧克力布朗尼千層: { en: 'Chocolate Brownie Mille Crepe', ja: 'チョコブラウニーミルクレープ', ko: '초콜릿 브라우니 밀크레이프' },
  經典提拉米蘇: { en: 'Classic Tiramisu', ja: 'クラシックティラミス', ko: '클래식 티라미수' },
  奶酒提拉米蘇: { en: 'Cream Liqueur Tiramisu', ja: 'クリームリキュールのティラミス', ko: '크림 리큐어 티라미수' },
  抹茶提拉米蘇: { en: 'Matcha Tiramisu', ja: '抹茶ティラミス', ko: '말차 티라미수' },
  柚子蘋果提拉米蘇: { en: 'Yuzu Apple Tiramisu', ja: '柚子りんごティラミス', ko: '유자 사과 티라미수' },
  摩卡焦糖提拉米蘇: { en: 'Mocha Caramel Tiramisu', ja: 'モカキャラメルティラミス', ko: '모카 캐러멜 티라미수' },
  焦糖烤布丁戚風: { en: 'Caramel Pudding Chiffon Cake', ja: 'キャラメル焼きプリンシフォン', ko: '캐러멜 푸딩 시폰 케이크' },
  莓果戚風蛋糕: { en: 'Berry Chiffon Cake', ja: 'ベリーシフォンケーキ', ko: '베리 시폰 케이크' },
  經典烤布丁: { en: 'Classic Baked Pudding', ja: 'クラシック焼きプリン', ko: '클래식 구운 푸딩' },
  巴斯克: { en: 'Basque', ja: 'バスク', ko: '바스크' },
  千層: { en: 'Mille Crepe', ja: 'ミルクレープ', ko: '밀크레이프' },
  提拉米蘇: { en: 'Tiramisu', ja: 'ティラミス', ko: '티라미수' },
  戚風: { en: 'Chiffon', ja: 'シフォン', ko: '시폰' },
  單品: { en: 'Signature', ja: '単品', ko: '단품' },
  經典: { en: 'Classic', ja: 'クラシック', ko: '클래식' },
  亮色: { en: 'Bright', ja: '明るい味わい', ko: '산뜻한 맛' },
  深色: { en: 'Deep', ja: '深い味わい', ko: '깊은 맛' },
  暖色: { en: 'Warm', ja: 'あたたかい味わい', ko: '따뜻한 맛' },
  果香: { en: 'Fruity', ja: 'フルーティー', ko: '과일 향' },
  美式咖啡: { en: 'Americano', ja: 'アメリカーノ', ko: '아메리카노' },
  經典拿鐵: { en: 'Classic Latte', ja: 'カフェラテ', ko: '카페라테' },
  日本柚子美式: { en: 'Japanese Yuzu Americano', ja: '柚子アメリカーノ', ko: '유자 아메리카노' },
  西西里美式: { en: 'Sicilian Lemon Americano', ja: 'シチリアレモンアメリカーノ', ko: '시칠리아 레몬 아메리카노' },
  烤布丁拿鐵: { en: 'Baked Pudding Latte', ja: '焼きプリンラテ', ko: '구운 푸딩 라테' },
  焙茶拿鐵: { en: 'Hojicha Latte', ja: 'ほうじ茶ラテ', ko: '호지차 라테' },
  抹茶拿鐵: { en: 'Matcha Latte', ja: '抹茶ラテ', ko: '말차 라테' },
  薄荷茶: { en: 'Mint Tea', ja: 'ミントティー', ko: '민트티' },
  博士茶: { en: 'Rooibos Tea', ja: 'ルイボスティー', ko: '루이보스티' },
  花草茶: { en: 'Herbal Tea', ja: 'ハーブティー', ko: '허브티' },
  蕎麥茶: { en: 'Buckwheat Tea', ja: 'そば茶', ko: '메밀차' },
};

export const localizeFood = (name: string, language: Language): string =>
  language === 'zh' ? name : FOOD_NAMES[name]?.[language] ?? name;

export const V1_CARD_TEXT = {
  en: {
    tapNext: 'Tap right to continue', prev: 'Previous card', next: 'Next card', position: 'Card {n} of {total}',
    startOwn: 'Take the quiz yourself',
    retake: 'Retake the quiz',
    rarityNote: 'These percentages are rough estimates with no single official source. They are not statistics from Kiwimu quiz takers.',
    lineShare: 'My Kiwimu soul dessert is "{dessert}". Which dessert are you? {url}',
    v2: {
      badge: 'KIWIMU V2 In-depth report', done: 'V1 complete', unlocks: 'What you can read',
      items: ['A full reading of your A / T variant', 'Four dimensions, career and relationships', 'Archetypes, soul dessert and a takeaway'],
      preview: 'V1 stays free forever. V2 simply opens this personality one layer deeper.',
      languageNote: 'The V2 report is written in Traditional Chinese.',
      cta: 'Open the V2 report', back: 'Back to the free report',
    },
  },
  ja: {
    tapNext: '右側をタップして次へ', prev: '前のカード', next: '次のカード', position: 'カード {n} / {total}',
    startOwn: '自分も診断してみる',
    retake: 'もう一度診断する',
    rarityNote: '割合はおおよその目安で、単一の公式データに基づくものではありません。Kiwimuの診断を受けた方の統計でもありません。',
    lineShare: '私のKiwimuソウルデザートは「{dessert}」でした。あなたはどのデザート？ {url}',
    v2: {
      badge: 'KIWIMU V2 詳細レポート', done: 'V1 完了', unlocks: '読める内容',
      items: ['A / T タイプ別のくわしい解説', '4つの次元、仕事と人間関係', '人物像、ソウルデザート、持ち帰る言葉'],
      preview: 'V1はこれからもずっと無料です。V2では、この性格をもう一段深く読み解きます。',
      languageNote: 'V2レポートは繁体字中国語で書かれています。',
      cta: 'V2レポートを見る', back: '無料レポートに戻る',
    },
  },
  ko: {
    tapNext: '오른쪽을 눌러 계속하기', prev: '이전 카드', next: '다음 카드', position: '카드 {n} / {total}',
    startOwn: '나도 테스트하기',
    retake: '다시 테스트하기',
    rarityNote: '비율은 대략적인 추정치이며 하나의 공식 자료에 근거한 것이 아닙니다. Kiwimu 테스트 참여자의 통계도 아닙니다.',
    lineShare: '나의 Kiwimu 소울 디저트는 "{dessert}"예요. 당신은 어떤 디저트인가요? {url}',
    v2: {
      badge: 'KIWIMU V2 심층 보고서', done: 'V1 완료', unlocks: '읽을 수 있는 내용',
      items: ['A / T 유형별 자세한 해설', '네 가지 차원, 커리어와 관계', '인물 원형, 소울 디저트, 마음에 담아갈 문장'],
      preview: 'V1은 앞으로도 계속 무료입니다. V2에서는 이 성격을 한 층 더 깊이 살펴봅니다.',
      languageNote: 'V2 보고서는 번체 중국어로 작성되어 있습니다.',
      cta: 'V2 보고서 보기', back: '무료 보고서로 돌아가기',
    },
  },
} as const;

export const v1CardText = (language: Language) => V1_CARD_TEXT[language === 'zh' ? 'en' : language];

// 共用導覽列（五站同一份檔案，不可單站改）的外語文字，由 LocalizedUniverseRail 套用。
export const RAIL_TEXT: Record<string, Names> = {
  人格測驗: { en: 'Quiz', ja: '性格診断', ko: '성격 테스트' },
  逛月島: { en: 'Map', ja: '島めぐり', ko: '섬 둘러보기' },
  直接購買: { en: 'Shop', ja: '購入', ko: '구매' },
  扭蛋遊戲: { en: 'Gacha', ja: 'ガチャ', ko: '가챠' },
  我的護照: { en: 'Passport', ja: 'パスポート', ko: '내 여권' },
  '森林展覽 ': { en: 'Forest Exhibition ', ja: '森の展示 ', ko: '숲 전시 ' },
  '臺灣森林冠層・另開分頁': { en: 'Taiwan forest canopy, opens in a new tab', ja: '台湾の森林樹冠・別タブで開く', ko: '대만 숲 수관층・새 탭에서 열기' },
  '森林展覽：島嶼之上｜臺灣森林冠層（另開分頁）': { en: 'Forest exhibition: Taiwan forest canopy (opens in a new tab)', ja: '森の展示：台湾の森林樹冠（別タブで開く）', ko: '숲 전시: 대만 숲 수관층(새 탭에서 열기)' },
  更多: { en: 'More', ja: 'その他', ko: '더 보기' },
  更多站點: { en: 'More sites', ja: 'その他のサイト', ko: '더 많은 사이트' },
  更多站點與森林展覽: { en: 'More sites and the forest exhibition', ja: 'その他のサイトと森の展示', ko: '더 많은 사이트와 숲 전시' },
  'Kiwimu Universe 五站與展覽導覽': { en: 'Kiwimu Universe sites and exhibition', ja: 'Kiwimu Universe サイトと展示の案内', ko: 'Kiwimu Universe 사이트와 전시 안내' },
  'Kiwimu Universe 站點與展覽': { en: 'Kiwimu Universe sites', ja: 'Kiwimu Universe サイト', ko: 'Kiwimu Universe 사이트' },
};
