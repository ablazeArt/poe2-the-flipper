export type Lang = "en" | "th";

export interface Copy {
  appSubtitle: string;
  leagueLabel: string;
  loadingLeaguesOption: string;
  goldFeeBtn: string;
  refreshBtn: string;
  scanningBtn: string;
  langToggleLabel: string;

  // Control strip
  controlsAriaLabel: string;
  startCurrencyLabel: string;
  budgetLabel: (shortName: string) => string;
  budgetPlaceholder: string;
  hopModeLabel: string;
  hopModeAll: string;
  hopMode2: string;
  hopMode3: string;
  targetSpreadLabel: string;
  spreadReal: string;
  spreadSim: (pct: number) => string;
  minLiquidityLabel: string;
  liqAll: string;
  liqMedium: (unit: string) => string;
  liqHigh: (unit: string) => string;
  slippageLabel: string;
  slippageNone: string;
  slippagePerLeg: (pct: number) => string;
  profitableOnlyLabel: string;

  // Market strip
  pairsScanned: string;
  routesFound: string;
  updatedAt: string;

  // Top route spotlight
  topRouteLabel: string;
  inspectStepsBtn: string;
  hideStepsBtn: string;

  // States
  errorTitle: string;
  retryBtn: string;
  loadingTitle: string;
  loadingDesc: (league: string) => string;
  emptyNoDataTitle: (league: string) => string;
  emptyNoDataDesc: string;
  switchToLeague: (league: string) => string;
  emptyFilteredTitle: string;
  emptyBudgetDesc: string;
  empty2HopDesc: string;
  emptyProfitableDesc: string;
  emptyLiquidityDesc: string;
  simulate2HopBtn: string;
  showAllRoutesBtn: string;
  resetFiltersBtn: string;

  // Table headers & rows
  tableAriaLabel: string;
  colRoute: string;
  colProfitPer1kGold: string;
  colNetProfit: string;
  colRoi: string;
  colTotalGold: string;
  colLiquidity: string;
  colAction: string;
  hopBadge: (hops: 2 | 3) => string;
  legTitle: (index: number, targetShort: string) => string;
  edgeDirect: string;
  edgeInferred: string;
  legPay: string;
  legRate: string;
  legReceive: string;
  legWantHeader: string;
  legHaveHeader: string;
  legRatioHeader: string;
  summaryStart: string;
  summaryEnd: string;
  summaryProfit: string;
  legGoldCost: (perUnit: number) => string;
  legPairVolume: string;
  note2HopSim: (pct: number) => string;
  noteHourlyAvg: string;

  // Footer
  footerLeft: string;
  footerRightPrefix: string;
  footerRightSuffix: string;

  // Gold Fee Drawer
  drawerTitle: string;
  drawerDesc: string;
  drawerCloseAria: string;
  drawerFallbackLabel: string;
  drawerResetAll: (count: number) => string;
  drawerEmpty: string;
  drawerDefaultFee: (fee: number, custom: boolean) => string;
  drawerInputAria: (name: string) => string;

  // Tabs & Custom Calculator
  tabScanner: string;
  tabCustom: string;
  customizeRouteBtn: string;
  customTitle: string;
  customSubtitle: string;
  customAddStep: string;
  customFillMarket: string;
  customLoadExample: string;
  customRemoveStep: string;
  customCloseLoop: (shortName: string) => string;
  customOpenChainNote: string;
  customWantInputAria: (stepNum: number) => string;
  customHaveInputAria: (stepNum: number) => string;
  customUseMarketRate: string;
  customLoadedFromScanner: string;
  customStartWith: string;
  customRouteFlow: string;
  customStepRateLabel: string;
  customYouPay: string;
  customYouGet: string;
  customGoldBreakdown: string;
  customFaustusSheet: string;
  customFaustusWantHave: string;
  customScaleLabel: string;
  customProfitPer1kTitle: string;
  categoryLabel: string;
  loadingCategoryDesc: (league: string, category: string) => string;
}

const EN: Copy = {
  appSubtitle:
    "2-Hop & 3-Hop Arbitrage + Profit per 1,000 Gold (hourly poe.ninja data)",
  leagueLabel: "League",
  loadingLeaguesOption: "Loading leagues...",
  goldFeeBtn: "Gold Fees",
  refreshBtn: "Refresh",
  scanningBtn: "Scanning...",
  langToggleLabel: "Language selector",

  controlsAriaLabel: "Scanner parameters and filters",
  startCurrencyLabel: "Starting Currency",
  budgetLabel: (shortName) => `Budget (${shortName})`,
  budgetPlaceholder: "Enter budget, e.g. 100",
  hopModeLabel: "Flip Mode",
  hopModeAll: "All (2-Hop + 3-Hop)",
  hopMode2: "2-Hop (A → B → A)",
  hopMode3: "3-Hop (A → B → C → A)",
  targetSpreadLabel: "2-Hop Spread (Bid-Ask)",
  spreadReal: "0% (poe.ninja mid rate)",
  spreadSim: (pct) => `+${pct}% (simulated Bid-Ask)`,
  minLiquidityLabel: "Min Liquidity",
  liqAll: "All volumes",
  liqMedium: (unit) => `Medium (20+ ${unit}/hr)`,
  liqHigh: (unit) => `High (100+ ${unit}/hr)`,
  slippageLabel: "Slippage per Leg",
  slippageNone: "0% (no buffer)",
  slippagePerLeg: (pct) => `${pct}% per leg`,
  profitableOnlyLabel: "Profitable routes only (> 0)",

  pairsScanned: "Live pairs",
  routesFound: "Routes",
  updatedAt: "Updated",

  topRouteLabel: "Top Profit / 1k Gold",
  inspectStepsBtn: "Steps",
  hideStepsBtn: "Hide",

  errorTitle: "Failed to load market data",
  retryBtn: "Retry",
  loadingTitle: "Fetching Currency Exchange data from poe.ninja",
  loadingDesc: (league) =>
    `Loading pair-wise exchange rates and hourly volumes for ${league || "..."} to build 2-hop and 3-hop routes.`,
  emptyNoDataTitle: (league) =>
    `No poe.ninja exchange data for "${league}"`,
  emptyNoDataDesc:
    "poe.ninja returned 0 active currency pairs for this league (common on low-volume Hardcore leagues). Switch to an active league below:",
  switchToLeague: (league) => `Switch to ${league}`,
  emptyFilteredTitle: "No arbitrage routes match your filters",
  emptyBudgetDesc: "Enter a starting budget greater than 0 to calculate profit and gold cost.",
  empty2HopDesc:
    "poe.ninja reports hourly average rates without live Bid-Ask spreads. Set 2-Hop Spread to +1% or +2% to rank which pairs yield the highest Profit per 1,000 Gold when placing Bid/Ask orders.",
  emptyProfitableDesc:
    "No positive routes found in the latest hourly snapshot under your current Liquidity and Slippage settings.",
  emptyLiquidityDesc:
    "No connected currency pairs meet the selected minimum Liquidity threshold.",
  simulate2HopBtn: "Simulate +2% 2-Hop Spread",
  showAllRoutesBtn: "Show all routes (including negative)",
  resetFiltersBtn: "Reset Liquidity & Slippage",

  tableAriaLabel: "Arbitrage routes ledger",
  colRoute: "Route (2-Hop / 3-Hop)",
  colProfitPer1kGold: "Profit / 1k Gold",
  colNetProfit: "Net Profit",
  colRoi: "ROI %",
  colTotalGold: "Total Gold",
  colLiquidity: "Liquidity",
  colAction: "Breakdown",
  hopBadge: (hops) => `${hops}-Hop`,
  legTitle: (index, targetShort) => `Step ${index + 1}: Buy ${targetShort}`,
  edgeDirect: "Direct pair",
  edgeInferred: "Inverted pair",
  legPay: "Pay",
  legRate: "Rate",
  legReceive: "Receive",
  legWantHeader: "I Want (Receive)",
  legHaveHeader: "I Have (Pay)",
  legRatioHeader: "Ratio (Want : Have)",
  summaryStart: "Start",
  summaryEnd: "End",
  summaryProfit: "Net Profit",
  legGoldCost: (perUnit) => `Gold (${perUnit} G/unit)`,
  legPairVolume: "Pair volume",
  note2HopSim: (pct) =>
    `Note: This 2-hop route simulates a +${pct}% Bid-Ask spread on the return leg. Always verify live orderbook rates and exact gold fees at Faustus in-game.`,
  noteHourlyAvg:
    "Note: poe.ninja prices are hourly averages (~1 hr delay). Always verify live orderbook rates and exact gold fees at Faustus in-game before placing orders.",

  footerLeft: "PoE2 The Flipper: 2-Hop & 3-Hop Arbitrage + Profit per Gold",
  footerRightPrefix: "Rates and hourly volumes from",
  footerRightSuffix: "(10 min server cache)",

  drawerTitle: "Gold Fee Calibration",
  drawerDesc:
    "Base gold fee per 1 unit received (buy side). Adjust to match in-game Faustus fees; overrides are saved in your browser.",
  drawerCloseAria: "Close Gold Fee Calibration drawer",
  drawerFallbackLabel: "Default fallback:",
  drawerResetAll: (count) => `Reset all (${count})`,
  drawerEmpty: "Waiting for market currency data to load.",
  drawerDefaultFee: (fee, custom) =>
    `Default: ${fee} Gold${custom ? " (custom)" : ""}`,
  drawerInputAria: (name) => `Gold fee per 1 ${name}`,

  tabScanner: "Market Scanner",
  tabCustom: "Custom Calculator",
  customizeRouteBtn: "Customize",
  customTitle: "Custom Order Calculator",
  customSubtitle:
    "Enter exact Faustus ratios (I Want : I Have) for each step to compute real net profit, gold fees, and Profit per 1,000 Gold.",
  customAddStep: "+ Add Step",
  customFillMarket: "Fill poe.ninja Rates",
  customLoadExample: "Example (Ex → Chaos → Vaal → Ex)",
  customRemoveStep: "Remove",
  customCloseLoop: (shortName) => `Add return step → ${shortName}`,
  customOpenChainNote:
    "Open chain (end currency differs from start). Close the loop back to your starting currency to calculate Net Profit and Profit / 1k Gold.",
  customWantInputAria: (stepNum) => `Step ${stepNum} I Want ratio`,
  customHaveInputAria: (stepNum) => `Step ${stepNum} I Have ratio`,
  customUseMarketRate: "Market",
  customLoadedFromScanner: "Loaded from Scanner",
  customStartWith: "Starting Capital",
  customRouteFlow: "Order Chain (Left to Right)",
  customStepRateLabel: "Exchange Rate",
  customYouPay: "Pay",
  customYouGet: "Receive",
  customGoldBreakdown: "Gold Cost by Step",
  customFaustusSheet: "Faustus Order Cheat Sheet",
  customFaustusWantHave: "I Want : I Have",
  customScaleLabel: "Scale",
  customProfitPer1kTitle: "Profit per 1,000 Gold",
  categoryLabel: "Exchange Category",
  loadingCategoryDesc: (league, category) =>
    `Loading ${category} exchange pairs and hourly volumes for ${league || "..."}...`,
};

const TH: Copy = {
  appSubtitle:
    "2-Hop & 3-Hop Arbitrage + Profit per 1,000 Gold (ข้อมูลรายชั่วโมงจาก poe.ninja)",
  leagueLabel: "League",
  loadingLeaguesOption: "กำลังโหลด League...",
  goldFeeBtn: "ปรับค่า Gold Fee",
  refreshBtn: "รีเฟรชตลาด",
  scanningBtn: "กำลังสแกน...",
  langToggleLabel: "เลือกภาษา",

  controlsAriaLabel: "ตัวกรองและการตั้งค่าทุน",
  startCurrencyLabel: "Currency ตั้งต้น",
  budgetLabel: (shortName) => `ทุนตั้งต้น (${shortName})`,
  budgetPlaceholder: "ใส่จำนวนทุน เช่น 100",
  hopModeLabel: "รูปแบบการ Flip",
  hopModeAll: "ทั้งหมด (2 ต่อ + 3 ต่อ)",
  hopMode2: "2 ต่อ (A → B → A)",
  hopMode3: "3 ต่อ (A → B → C → A)",
  targetSpreadLabel: "Spread 2 ต่อ (Bid-Ask)",
  spreadReal: "0% (เรตจริง poe.ninja)",
  spreadSim: (pct) => `+${pct}% (จำลองตั้ง Bid-Ask)`,
  minLiquidityLabel: "Liquidity ขั้นต่ำ",
  liqAll: "ทั้งหมด (ทุกระดับ Vol)",
  liqMedium: (unit) => `Medium (20+ ${unit}/hr)`,
  liqHigh: (unit) => `High (100+ ${unit}/hr)`,
  slippageLabel: "เผื่อ Slippage ต่อขา",
  slippageNone: "0% (ไม่หักเพิ่ม)",
  slippagePerLeg: (pct) => `${pct}% ต่อขา`,
  profitableOnlyLabel: "แสดงเฉพาะเส้นทางที่ได้กำไรสุทธิ (> 0)",

  pairsScanned: "คู่แลกเปลี่ยนจริง",
  routesFound: "พบเส้นทาง",
  updatedAt: "อัปเดต",

  topRouteLabel: "คุ้มค่า Gold สูงสุดตอนนี้",
  inspectStepsBtn: "ดูขั้นตอน",
  hideStepsBtn: "ซ่อน",

  errorTitle: "ไม่สามารถโหลดข้อมูลตลาดได้",
  retryBtn: "ลองดึงข้อมูลใหม่",
  loadingTitle: "กำลังดึงข้อมูล Currency Exchange จาก poe.ninja",
  loadingDesc: (league) =>
    `ระบบกำลังโหลดอัตราแลกเปลี่ยนรายคู่และ Volume ของคู่หลักใน League ${league || "..."} เพื่อสร้างกราฟ 2-Hop และ 3-Hop Arbitrage`,
  emptyNoDataTitle: (league) =>
    `League "${league}" ยังไม่มีข้อมูลการซื้อขายบน poe.ninja`,
  emptyNoDataDesc:
    "poe.ninja ส่งข้อมูลกลับมา 0 คู่แลกเปลี่ยนสำหรับ League นี้ (มักเกิดกับ HC หรือลีกที่มีปริมาณซื้อขายน้อยมาก) สามารถสลับไปดู League ที่มีตลาดจริงด้านล่างได้ทันที",
  switchToLeague: (league) => `สลับไป ${league}`,
  emptyFilteredTitle: "ไม่พบเส้นทาง Arbitrage ที่ตรงตามเงื่อนไข",
  emptyBudgetDesc: "กรุณาระบุทุนตั้งต้นมากกว่า 0 เพื่อคำนวณกำไรและค่า Gold",
  empty2HopDesc:
    "poe.ninja เก็บเป็นราคากลางรายชั่วโมง (ไม่มี Bid-Ask สด) หากต้องการดูอันดับคู่ 2 ต่อที่คุ้มค่า Gold ที่สุด ลองตั้ง Spread 2 ต่อเป็น +1% หรือ +2% เพื่อจำลองการตั้งออเดอร์ซื้อ-ขายครับ",
  emptyProfitableDesc:
    "ในรอบข้อมูลรายชั่วโมงล่าสุด ไม่มีเส้นทางที่ได้กำไรเป็นบวกภายใต้ตัวกรอง Liquidity และ Slippage นี้",
  emptyLiquidityDesc:
    "ไม่มีคู่แลกเปลี่ยนที่เชื่อมต่อกันได้ภายใต้เกณฑ์ Liquidity ขั้นต่ำที่เลือก",
  simulate2HopBtn: "จำลอง Spread 2 ต่อ +2%",
  showAllRoutesBtn: "แสดงทุกเส้นทาง (รวมติดลบ)",
  resetFiltersBtn: "รีเซ็ต Liquidity และ Slippage",

  tableAriaLabel: "ตารางเส้นทาง Arbitrage",
  colRoute: "เส้นทาง (2 ต่อ / 3 ต่อ)",
  colProfitPer1kGold: "Profit / 1k Gold",
  colNetProfit: "Net Profit",
  colRoi: "ROI %",
  colTotalGold: "Total Gold",
  colLiquidity: "Liquidity",
  colAction: "วิธีแลก",
  hopBadge: (hops) => `${hops} ต่อ`,
  legTitle: (index, targetShort) => `ขาที่ ${index + 1}: แลกเข้า ${targetShort}`,
  edgeDirect: "เรตคู่จริง",
  edgeInferred: "คำนวณกลับด้าน",
  legPay: "จ่ายออก",
  legRate: "อัตราแลก",
  legReceive: "รับเข้า",
  legWantHeader: "I Want (รับเข้า)",
  legHaveHeader: "I Have (จ่ายออก)",
  legRatioHeader: "อัตราแลก (Want : Have)",
  summaryStart: "ทุนเริ่ม",
  summaryEnd: "จบได้",
  summaryProfit: "กำไรสุทธิ",
  legGoldCost: (perUnit) => `ค่า Gold (${perUnit} G/ชิ้น)`,
  legPairVolume: "Volume คู่นี้",
  note2HopSim: (pct) =>
    `หมายเหตุ: เส้นทาง 2 ต่อนี้คำนวณโดยจำลองส่วนต่าง Bid-Ask +${pct}% บนขาขายกลับ ควรเช็ก Orderbook และค่า Gold จริงที่หน้าต่าง Faustus ก่อนวางออเดอร์เสมอ`,
  noteHourlyAvg:
    "หมายเหตุ: ราคาจาก poe.ninja เป็นค่าเฉลี่ยรายชั่วโมง (ดีเลย์ประมาณ 1 ชม.) ควรตรวจสอบอัตราแลกและค่า Gold จริงที่หน้าต่าง Faustus ในเกมก่อนวางออเดอร์เสมอ",

  footerLeft: "PoE2 The Flipper: 2-Hop & 3-Hop Arbitrage + Profit per Gold",
  footerRightPrefix: "ข้อมูลราคาและปริมาณซื้อขายจาก",
  footerRightSuffix: "(แคชฝั่งเซิร์ฟเวอร์ 10 นาที)",

  drawerTitle: "ปรับค่า Gold Fee",
  drawerDesc:
    "ค่าทองฐานต่อ 1 หน่วยที่รับเข้า (ฝั่งซื้อ) ปรับให้ตรงกับหน้าต่าง Faustus ในเกมได้ทันที ค่าที่แก้จะถูกบันทึกไว้ในเบราว์เซอร์ของคุณ",
  drawerCloseAria: "ปิดหน้าต่างปรับค่า Gold Fee",
  drawerFallbackLabel: "ค่าเริ่มต้น (Fallback):",
  drawerResetAll: (count) => `รีเซ็ตทั้งหมด (${count})`,
  drawerEmpty: "รอโหลดข้อมูล Currency จากตลาดก่อนครับ",
  drawerDefaultFee: (fee, custom) =>
    `ค่าเริ่มต้น: ${fee} Gold${custom ? " (ปรับเอง)" : ""}`,
  drawerInputAria: (name) => `ค่า Gold ต่อ 1 ${name}`,

  tabScanner: "สแกนตลาด (Scanner)",
  tabCustom: "คำนวณแบบ Custom",
  customizeRouteBtn: "ปรับเรทเอง",
  customTitle: "คำนวณกำไร & Gold Fee แบบ Custom",
  customSubtitle:
    "กรอกเรตตามหน้าต่าง Faustus ในเกมทีละขา (I Want : I Have) เพื่อคำนวณกำไรสุทธิ, ค่า Gold รวม และกำไรต่อ 1,000 Gold ได้ทันที",
  customAddStep: "+ เพิ่มขาแลก",
  customFillMarket: "เติมเรตจาก poe.ninja",
  customLoadExample: "ตัวอย่าง (Ex → Chaos → Vaal → Ex)",
  customRemoveStep: "ลบขานี้",
  customCloseLoop: (shortName) => `เพิ่มขาขายกลับ → ${shortName}`,
  customOpenChainNote:
    "ลูปยังไม่ปิดกลับสกุลเงินตั้งต้น กดเพิ่มขาขายกลับด้านขวาเพื่อคำนวณกำไรสุทธิและ Profit / 1k Gold",
  customWantInputAria: (stepNum) => `อัตรา I Want ขาที่ ${stepNum}`,
  customHaveInputAria: (stepNum) => `อัตรา I Have ขาที่ ${stepNum}`,
  customUseMarketRate: "เรตตลาด",
  customLoadedFromScanner: "ดึงมาจาก Scanner",
  customStartWith: "ทุนตั้งต้น",
  customRouteFlow: "ลำดับการแลก (ซ้ายไปขวา)",
  customStepRateLabel: "เรตที่แลก",
  customYouPay: "จ่าย",
  customYouGet: "ได้",
  customGoldBreakdown: "สัดส่วนค่า Gold แต่ละขา",
  customFaustusSheet: "โพยกรอกหน้าต่าง Faustus",
  customFaustusWantHave: "I Want : I Have",
  customScaleLabel: "คูณทุน",
  customProfitPer1kTitle: "กำไรต่อ 1,000 Gold",
  categoryLabel: "หมวดหมู่ตลาด (Exchange Category)",
  loadingCategoryDesc: (league, category) =>
    `กำลังดึงข้อมูลคู่แลกเปลี่ยนหมวด ${category} และ Volume รายชั่วโมงใน League ${league || "..."}...`,
};

export const DICTIONARY: Record<Lang, Copy> = { en: EN, th: TH };
