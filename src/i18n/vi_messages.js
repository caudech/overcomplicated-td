// src/i18n/vi_messages.js — Exact & regex-pattern Vietnamese translator for runtime
// emitEvent(), logUnlockEvent(), addTelemetry(), defeatReason, and tripReason strings.
// Translating at display time keeps state saves 100% compatible across EN <-> VI.

import { VI_AMMO, VI_BUILDINGS, VI_COMMODITIES, VI_FOUNDATIONS, VI_NEUTRALS, VI_PERMITS, VI_PRESETS, VI_STAFF_ROLES, VI_TECH, VI_UNLOCK_TIERS, VI_WEATHER } from './vi_data.js';

// Lookup English label -> Vietnamese label
const EN_TO_VI = {
  // Presets
  'Pre-Wired Starter Site': VI_PRESETS.starter_site.label,
  'Blank Lot': VI_PRESETS.blank_lot.label,
  // Permits
  'Industrial Zone Permit': VI_PERMITS.zone_permit.label,
  'Heavy Weapon License': VI_PERMITS.heavy_weapon.label,
  'Hazardous Waste Waiver': VI_PERMITS.hazmat_waiver.label,
  'Noise Variance Permit': VI_PERMITS.noise_variance.label,
  'Overtime Exemption': VI_PERMITS.overtime_exempt.label,
  // Commodities
  'Scrap Iron': VI_COMMODITIES.scrapIron.label,
  'Refined Copper': VI_COMMODITIES.refinedCopper.label,
  'Enriched Uranium': VI_COMMODITIES.enrichedUranium.label,
  'Industrial Coolant': VI_COMMODITIES.coolantL.label,
  'Liquid Nitrogen': VI_COMMODITIES.liquidNitrogenL.label,
  'Espresso Beans': VI_COMMODITIES.coffeeBeans.label,
  'Structural Steel': VI_COMMODITIES.steelPlate.label,
  // Weather
  'Clear': VI_WEATHER.clear.label,
  'Heavy Rain': VI_WEATHER.rain.label,
  'Dense Fog': VI_WEATHER.fog.label,
  'Acid Rain': VI_WEATHER.acid_rain.label,
  'Heatwave': VI_WEATHER.heatwave.label,
  'Blizzard': VI_WEATHER.blizzard.label,
  'Solar Flare': VI_WEATHER.solar_flare.label,
  // Foundations
  'Timber Frame': VI_FOUNDATIONS.wood.label,
  'Wet Concrete': VI_FOUNDATIONS.wet_concrete.label,
  'Cured Concrete': VI_FOUNDATIONS.cured_concrete.label,
  'Reinforced Steel': VI_FOUNDATIONS.reinforced_steel.label,
  'Titanium Slab': VI_FOUNDATIONS.titanium.label,
  'Shock-Mounted Base': VI_FOUNDATIONS.shock_mounted.label,
  // Ammo
  'FMJ Ball': VI_AMMO.fmj.label,
  'Armor-Piercing': VI_AMMO.ap.label,
  'Hollow Point': VI_AMMO.hollow_point.label,
  'Incendiary': VI_AMMO.incendiary.label,
  'Cryo Shell': VI_AMMO.cryo.label,
  'EMP Capacitor': VI_AMMO.emp.label,
  'Acid Vial': VI_AMMO.acid.label,
  'Silver Slug': VI_AMMO.silver.label,
  'Sonic Cartridge': VI_AMMO.sonic.label,
  'Antimatter Capsule': VI_AMMO.antimatter.label,
  'Shrapnel Canister': VI_AMMO.shrapnel.label,
  'Timed Flak': VI_AMMO.flak.label,
  // Staff roles
  'Turret Operator': VI_STAFF_ROLES.operator.label,
  'Maintenance Mechanic': VI_STAFF_ROLES.mechanic.label,
  'Logistics Tech': VI_STAFF_ROLES.logistics_tech.label,
  'Janitor / Hazmat': VI_STAFF_ROLES.janitor.label,
  'Security / Counter-Intel': VI_STAFF_ROLES.security.label,
  'Corporate Lawyer': VI_STAFF_ROLES.lawyer.label,
  // Buildings
  'Ore Extractor': VI_BUILDINGS.extractor.label,
  'Blast Smelter': VI_BUILDINGS.smelter.label,
  'Ammo Press': VI_BUILDINGS.ammo_press.label,
  'Conveyor Belt': VI_BUILDINGS.conveyor.label,
  'Coolant Pipe': VI_BUILDINGS.pipe.label,
  'Data Fiber Cable': VI_BUILDINGS.fiber_cable.label,
  '3-Phase Power Line': VI_BUILDINGS.power_line.label,
  'Drone Charge Pad': VI_BUILDINGS.drone_pad.label,
  'Diesel Generator': VI_BUILDINGS.diesel_gen.label,
  'Solar Array': VI_BUILDINGS.solar_array.label,
  'Wind Turbine': VI_BUILDINGS.wind_turbine.label,
  'Nuclear Fission Plant': VI_BUILDINGS.nuclear_reactor.label,
  'Wireless Relay': VI_BUILDINGS.wireless_relay.label,
  'Drainage Sump Pump': VI_BUILDINGS.sump_pump.label,
  'Janitor Bot Bay': VI_BUILDINGS.janitor_bay.label,
  'Waste Incinerator': VI_BUILDINGS.incinerator.label,
  'Jersey Barricade': VI_BUILDINGS.barricade.label,
  'Elevated Bridge Span': VI_BUILDINGS.bridge_span.label,
  'Basic Turret (Mk-I)': VI_BUILDINGS.basic_turret.label,
  'Operator Control Post': VI_BUILDINGS.operator_desk.label,
  // Enemies & Neutrals
  'Scout Buggy': 'Xe trinh sát',
  'Armored Truck': 'Xe tải bọc thép',
  'Siege Tank': 'Xe tăng công thành',
  'Subterranean Sapper': 'Đơn vị đào hầm ngầm',
  'Recon Drone': 'Drone trinh sát',
  'Chaff Bomber': 'Máy bay ném mồi nhiễu',
  'Civilian Refugee Van': VI_NEUTRALS.refugee_van.label,
  'Merchant Trade Convoy': VI_NEUTRALS.merchant_convoy.label,
  'EPA Environmental Inspector': VI_NEUTRALS.epa_inspector.label,
  'OSHA Safety Auditor': VI_NEUTRALS.safety_auditor.label,
  'Environmental Protesters': VI_NEUTRALS.protester_group.label,
  // Tier titles
  'Core Perimeter Operations': VI_UNLOCK_TIERS[0].title,
  'Foundations, Heat & Subterranean Mains': VI_UNLOCK_TIERS[1].title,
  '3-Phase Grid, Weather & Air Drones': VI_UNLOCK_TIERS[2].title,
  'Modular Engineering, Shields & Chemistry': VI_UNLOCK_TIERS[3].title,
  'HR, Unions, Bureaucracy & Shared Roads': VI_UNLOCK_TIERS[4].title,
  'Nuclear Fission, Markets & Espionage': VI_UNLOCK_TIERS[5].title,
  'Full Escalation: Tech, Flares & Enforcers': VI_UNLOCK_TIERS[6].title,
  // Tech labels
  'Precision Rifling': VI_TECH.mil_rifling.label,
  'Spring Autoloaders': VI_TECH.mil_autoload.label,
  'Wind-Compensated FCS': VI_TECH.mil_ballistics.label,
  'Harmonic Shield Tuners': VI_TECH.mil_harmonics.label,
  'Overclocked Rail Capacitor': VI_TECH.mil_rail_gov.label,
  'High-Torque Belt Motors': VI_TECH.log_belts.label,
  'Expanded Hoppers': VI_TECH.log_hoppers.label,
  'Carbon-Fiber Drone Props': VI_TECH.log_drones.label,
  'Magnetic Casing Sweepers': VI_TECH.log_roomba.label,
  'Elevated Mag-Conveyors': VI_TECH.log_maglev.label,
  'Auto-Reset Sector Relays': VI_TECH.grd_autorelay.label,
  'Super-Grade Busbars': VI_TECH.grd_copper.label,
  'Aero Wind Brakes': VI_TECH.grd_windbrake.label,
  'Xenon Scrubbing Loops': VI_TECH.grd_xenon.label,
  'Passive Gravity SCRAM': VI_TECH.grd_passive_scram.label,
  'Dual-Boiler Espresso Bar': VI_TECH.hr_espresso.label,
  'Ergonomic Control Chairs': VI_TECH.hr_ergo.label,
  'Cross-Cert Seminars': VI_TECH.hr_training.label,
  'Gatehouse Badge Scanners': VI_TECH.hr_polygraph.label,
  'Autonomous AI Operators': VI_TECH.hr_auto_ai.label,
  'Carbon-Copy Stamp Desk': VI_TECH.leg_fasttrack.label,
  'Municipal Noise Lobbyist': VI_TECH.leg_lobby.label,
  'Offshore Tariff Broker': VI_TECH.leg_shell_co.label,
  'Binding Arbitration Clause': VI_TECH.leg_arbitration.label
};

function trLbl(s) {
  if (!s) return s;
  const trimmed = s.trim();
  if (EN_TO_VI[trimmed]) return EN_TO_VI[trimmed];
  const upper = Object.entries(EN_TO_VI).find(([k]) => k.toUpperCase() === trimmed);
  if (upper) return upper[1].toUpperCase();
  return s;
}

// Exact static messages
const EXACT = {
  'HQ Integrity reached 0': 'Độ bền HQ đã chạm mức 0',
  'Bankruptcy remained unresolved past 90s grace period': 'Phá sản không được giải quyết quá thời hạn ân hạn 90s',
  'Court Injunction remained unresolved past 90s grace period': 'Lệnh đình chỉ tòa án không được giải quyết quá 90s',
  'Nuclear Reactor Meltdown breached containment': 'Sự cố tan chảy lò phản ứng hạt nhân phá vỡ vỏ bọc',
  'Manual disconnect': 'Ngắt thủ công',
  'All 7 escalation tiers active immediately.': 'Toàn bộ 7 bậc leo thang được kích hoạt ngay.',
  'Tier 0 active: Turret #1 firing FMJ on stable power; new mechanics unlock as waves progress.': 'Bậc 0 đang hoạt động: Tháp pháo #1 bắn FMJ trên nguồn điện ổn định; cơ chế mới sẽ mở qua từng đợt.',
  'Blank Lot granted with bonus funds and Bureaucracy Stamps.': 'Đất trống đi kèm ngân sách và Con dấu hành chính thưởng.',
  'Tactical Pause engaged.': 'Đã bật tạm dừng chiến thuật.',
  'Simulation resumed.': 'Đã tiếp tục mô phỏng.',
  'Planning Mode enabled (paused blueprints).': 'Đã bật chế độ Quy hoạch (tạm dừng vẽ bản thiết kế).',
  'Planning Mode closed.': 'Đã đóng chế độ Quy hoạch.',
  'Incident Memo history reset — popups will trigger again.': 'Đã đặt lại lịch sử thông báo sự cố — các cửa sổ sẽ hiện lại.',
  'Full state saved to localStorage.': 'Đã lưu toàn bộ trạng thái vào localStorage.',
  'No localStorage save found.': 'Không tìm thấy bản lưu localStorage.',
  'Invalid save schema.': 'Cấu trúc tệp lưu không hợp lệ.',
  'Exported JSON save file.': 'Đã xuất tệp lưu JSON.',
  'Imported JSON invalid.': 'Tệp JSON nhập vào không hợp lệ.',
  'EPA/OSHA Inspection PASSED — compliance ledger clean (+4 rep).': 'Thanh tra EPA/OSHA ĐẠT — hồ sơ tuân thủ sạch (+4 uy tín).',
  'DEFEAT: Corporate Bankruptcy liquidated defense site!': 'THẤT BẠI: Phá sản doanh nghiệp đã thanh lý toàn bộ căn cứ!',
  'DEFEAT: Court Injunction permanently shuttered site operations!': 'THẤT BẠI: Lệnh đình chỉ tòa án đã đóng cửa vĩnh viễn căn cứ!',
  'Automation Tax levied for Autonomous AI Operators: -$160.': 'Thu Thuế tự động hóa cho AI vận hành tự chủ: -$160.',
  'EMERGENCY SCRAM: Control rods dropped to 100%, coolant valves wide open!': 'SCRAM KHẨN CẤP: Thanh điều khiển hạ 100%, van làm mát mở hết cỡ!',
  '[GRACE T2] Voltage sag detected (soft fire-rate dip, no BIOS lock).': '[ÂN HẠN B2] Phát hiện sụt áp (giảm nhẹ tốc bắn, chưa khóa BIOS).',
  'SABOTAGE: Unauthorized 38 kW shunt injected on Sector B Phase A!': 'PHÁ HOẠI: Chèn dòng rò 38 kW trái phép vào Khu B Pha A!',
  'SABOTAGE: 35L industrial coolant vanished from reserve manifold.': 'PHÁ HOẠI: 35L dung dịch làm mát biến mất khỏi bồn dự trữ.',
  'SABOTAGE: Espresso tank spiked with decaf — crew caffeine plummeted!': 'PHÁ HOẠI: Bình Espresso bị pha decaf — caffeine nhân sự tụt thê thảm!',
  'Staff formed Local #404 Defense Technicians Union! Watch morale and wages.': 'Nhân sự đã lập Công đoàn Local #404! Hãy theo dõi tinh thần và tiền lương.',
  'FULL CHAOS MODE: All 7 escalation tiers unlocked immediately.': 'CHẾ ĐỘ HỖN LOẠN: Đã mở ngay toàn bộ 7 bậc leo thang.',
  'Legacy Phase 5 save migrated to Full Chaos mode (all tiers unlocked).': 'Bản lưu cũ đã chuyển sang chế độ Hỗn loạn tối đa (mở hết các bậc).',
  '[GRACE T1] Thermal warning: barrel heat climbing — no permanent melt during intro wave.': '[ÂN HẠN B1] Cảnh báo nhiệt: nòng đang nóng lên — chưa chảy nòng ở đợt giới thiệu.',
  '[GRACE T2] Grid advisory: phase imbalance warning (soft fire-rate dip instead of hard breaker trip).': '[ÂN HẠN B2] Cảnh báo điện: lệch pha nhẹ (chỉ giảm nhẹ tốc bắn thay vì nhảy cầu dao).',
  '[GRACE T3] Ballistics advisory: mismatched ammo detected (warning only during grace wave).': '[ÂN HẠN B3] Cảnh báo đạn đạo: phát hiện đạn sai cỡ (chỉ cảnh báo ở đợt ân hạn).',
  '[GRACE T4] EPA $0 warning citation issued — compliance enforcement begins next wave.': '[ÂN HẠN B4] EPA gửi cảnh cáo $0 — chế tài tuân thủ bắt đầu từ đợt sau.',
  '[GRACE T5] Nuclear advisory: core temperature warning — meltdown escalation paused during grace wave.': '[ÂN HẠN B5] Cảnh báo hạt nhân: nhiệt lõi cao — tạm hoãn tan chảy ở đợt ân hạn.',
  '[GRACE T6] Solar Flare interference warning — relay resilience buffer active during grace wave.': '[ÂN HẠN B6] Cảnh báo bão từ Mặt Trời — bộ đệm bảo vệ trạm phát đang bật ở đợt ân hạn.',
  'All tiers already unlocked': 'Đã mở toàn bộ các bậc',
  'Maximum 3 Form 88-B Extensions used this run': 'Đã dùng tối đa 3 đơn gia hạn 88-B trong ván này',
  'Need 2 Bureaucracy Stamps for Form 88-B': 'Cần 2 Con dấu hành chính cho đơn 88-B',
  'Need $500 credits for Form 88-B': 'Cần $500 tín dụng cho đơn 88-B'
};

// Ordered regex patterns for dynamic messages
const PATTERNS = [
  [/^Site initialized: (.+) \[(.+)\]\.$/, (_, p, m) => `Đã khởi tạo khu: ${trLbl(p)} [${m === 'Full Chaos' ? 'Hỗn loạn tối đa' : 'Chiến dịch tăng dần B0'}].`],
  [/^Save failed: (.+)$/, (_, e) => `Lưu thất bại: ${e}`],
  [/^Loaded save \((.+), tick (\d+)\)\.$/, (_, p, t) => `Đã tải bản lưu (${p}, nhịp ${t}).`],
  [/^Load failed: (.+)$/, (_, e) => `Tải thất bại: ${e}`],
  [/^Imported save: (.+)\.$/, (_, f) => `Đã nhập bản lưu: ${f}.`],
  [/^Import error: (.+)$/, (_, e) => `Lỗi nhập tệp: ${e}`],
  [/^Queued (.+) at \((.+)\)\.$/, (_, tool, c) => `Đã xếp hàng ${tool} tại (${c}).`],
  [/^Executed (\d+) queued planning order\(s\)\.$/, (_, n) => `Đã thực thi ${n} lệnh quy hoạch trong hàng chờ.`],
  [/^Manual salvo fired \(AZ ([\d.]+)°, EL ([\d.]+)°, CHG (\d+)%\)\.$/, (_, az, el, chg) => `Đã bắn loạt thủ công (PV ${az}°, Tà ${el}°, Liều ${chg}%).`],
  [/^Z-layer (-?\d+|xray) unlocks at Tier (\d+) \(Wave (\d+)\)\.$/, (_, z, t, w) => `Tầng Z ${z} mở khóa ở Bậc ${t} (Đợt ${w}).`],
  [/^Overlay "(.+)" unlocks at Tier (\d+) \(Wave (\d+)\)\.$/, (_, ov, t, w) => `Lớp phủ "${ov}" mở khóa ở Bậc ${t} (Đợt ${w}).`],

  // Bureaucracy & market
  [/^Submitted (.+) \((\d+) stamps, ETA (\d+)s\)\.$/, (_, l, s, e) => `Đã nộp ${trLbl(l)} (${s} dấu, chờ ${e}s).`],
  [/^STAMPED & APPROVED: (.+)! \((.+)\)$/, (_, l, ef) => `ĐÃ ĐÓNG DẤU DUYỆT: ${trLbl(l)}! (${ef})`],
  [/^INSPECTION FAILED! Fine \$(\d+) — (.+?)(\s*\[COURT INJUNCTION ACTIVE\])?$/, (_, f, v, inj) => `THANH TRA TRƯỢT! Phạt $${f} — ${v}${inj ? ' [LỆNH ĐÌNH CHỈ ĐANG HIỆU LỰC]' : ''}`],
  [/^Court injunction lifted after \$(\d+) settlement!$/, (_, f) => `Đã gỡ lệnh đình chỉ tòa án sau khi dàn xếp $${f}!`],
  [/^BUY (\d+) (.+) for \$(\d+) \(ETA (\d+)s\)\.$/, (_, q, l, tot, e) => `MUA ${q} ${trLbl(l)} giá $${tot} (về sau ${e}s).`],
  [/^SOLD (\d+) (.+) for \$(\d+)\.$/, (_, q, l, tot) => `BÁN ${q} ${trLbl(l)} thu $${tot}.`],
  [/^Bank loan #(.+) issued: \+\$(\d+) @ (\d+)%\/wave compounding\.$/, (_, id, a, r) => `Đã giải ngân vay #${id}: +$${a} @ lãi kép ${r}%/đợt.`],
  [/^Repaid \$(\d+) on loan (.+) \(rem: \$(\d+)\)\.$/, (_, p, id, rem) => `Đã trả $${p} cho khoản vay ${id} (còn: $${rem}).`],
  [/^TECH UNLOCKED: (.+) — (.+) \(Trade-off: (.+)\)$/, (_, l, ef, tr) => `ĐÃ MỞ CÔNG NGHỆ: ${trLbl(l)} — ${ef} (Đánh đổi: ${tr})`],
  [/^Researching (.+)\.\.\.$/, (_, l) => `Đang nghiên cứu ${trLbl(l)}...`],
  [/^Endless Mode authorized! Prepare for Wave (\d+)\.$/, (_, w) => `Đã cấp phép Chế độ Vô tận! Chuẩn bị cho Đợt ${w}.`],
  [/^VICTORY! Survived Wave (\d+) solvent, compliant, and reactor intact\.$/, (_, w) => `CHIẾN THẮNG! Sống sót qua Đợt ${w}, tài chính dương, đạt chuẩn EPA và lò an toàn.`],
  [/^LEGAL ENFORCER dispatched following incident on (.+)!$/, (_, t) => `Đội THI HÀNH PHÁP LUẬT đã xuất kích sau sự cố với ${t}!`],
  [/^\[GRACE T4\] EPA \$0 Warning Citation: ([\d.]+) dB > (\d+) dB cap\.$/, (_, p, c) => `[ÂN HẠN B4] Cảnh cáo EPA $0: ${p} dB > trần ${c} dB.`],
  [/^EPA Noise Citation: ([\d.]+) dB > (\d+) dB cap\. Fine \$(\d+)\.$/, (_, p, c, f) => `Trát phạt ồn EPA: ${p} dB > trần ${c} dB. Phạt $${f}.`],
  [/^Shipment landed: \+(\d+) (.+)\.$/, (_, q, l) => `Hàng đã cập bến: +${q} ${trLbl(l)}.`],
  [/^Loan (.+) compounded \+\$(\d+) interest \(balance \$(\d+)\)\.$/, (_, id, i, b) => `Khoản vay ${id} cộng lãi kép +$${i} (dư nợ $${b}).`],
  [/^Patent renewal fees charged: -\$(\d+)\.$/, (_, f) => `Đã thu phí gia hạn bản quyền: -$${f}.`],
  [/^\[GRACE T4\] Carbon Tax waived during intro wave \(\$(\d+)\)\.$/, (_, c) => `[ÂN HẠN B4] Miễn Thuế Carbon đợt giới thiệu ($${c}).`],
  [/^EPA Carbon Tax surcharge: -\$(\d+) \((\d+) kg CO2\)\.$/, (_, c, kg) => `Phụ thu Thuế Carbon EPA: -$${c} (${kg} kg CO2).`],

  // Chemistry
  [/^Chain Shock arced across (\d+) wet tiles \((\d+) enemies, (\d+) shorted\)\.$/, (_, t, e, s) => `Phóng điện liên hoàn qua ${t} ô ướt (${e} địch, ${s} chập mạch).`],
  [/^Infernal Blaze ignited at \((.+)\)! Black smoke blinding optics\.$/, (_, c) => `Hỏa hoạn dữ dội bùng cháy tại (${c})! Khói đen làm mù cảm biến.`],
  [/^Corrosion Gas plume at \((.+)\) melted armor & (\d+) structures\.$/, (_, c, n) => `Khí ăn mòn tại (${c}) làm chảy giáp & hại ${n} công trình.`],
  [/^Thermal Shock Shatter at \((.+)\) hit (\d+) enemies with shrapnel!$/, (_, c, n) => `Sốc nhiệt vỡ mảnh tại (${c}) trúng ${n} địch!`],
  [/^Heavy unit lost traction on ice at \((.+)\)(.*)$/, (_, c, tail) => `Đơn vị nặng trượt băng tại (${c})${tail.includes('rammed') ? ' và đâm vào công trình!' : '.'}`],
  [/^FUEL-AIR DETONATION at \((.+)\)! Permanent crater formed; (\d+) enemies blasted\.$/, (_, c, n) => `NỔ NHIÊN LIỆU-KHÔNG KHÍ tại (${c})! Tạo hố nổ vĩnh viễn; ${n} địch trúng nổ.`],
  [/^Acid rain runoff seeped into Z-1 groundwater beneath \((.+)\)\.$/, (_, c) => `Dòng chảy mưa axit đã thấm xuống nước ngầm Z-1 dưới (${c}).`],
  [/^Sonic resonance collapsed (.+) at \((.+)\)!$/, (_, w, c) => `Cộng hưởng sóng âm làm sập ${w.includes('bridge') ? 'nhịp cầu Z+1' : 'móng nứt'} tại (${c})!`],
  [/^Miasma cloud erupted from (\d+) decaying corpses at \((.+)\)! Morale -(\d+)\.$/, (_, n, c, m) => `Chướng khí bùng phát từ ${n} xác phân hủy tại (${c})! Tinh thần -${m}.`],

  // Enemies
  [/^(.+) entered shared road at (.+)\.$/, (_, l, s) => `${trLbl(l)} đã vào tuyến đường chung tại ${s}.`],
  [/^Wave (\d+) inbound \((\d+) contacts queued\)\.$/, (_, w, n) => `Đợt ${w} đang tới (${n} mục tiêu).`],
  [/^Enemy adaptation after Wave (\d+): equipped \[(.+)\]\.$/, (_, w, g) => `Địch thích nghi sau Đợt ${w}: trang bị [${g}].`],
  [/^FRIENDLY FIRE ON (.+)! Fine \$(\d+), Lawsuit #(\d+)(.*)$/, (_, l, f, n, tail) => `BẮN NHẦM VÀO ${trLbl(l)}! Phạt $${f}, Vụ kiện #${n}${tail ? ' — đã gọi đội Thi hành pháp luật!' : ''}`],
  [/^(.+) destroyed \(\+\$(\d+)\)\.$/, (_, l, b) => `Đã hạ ${trLbl(l)} (+$${b}).`],
  [/^Subterranean Sapper awakened by (\d+) dB noise at \((.+)\)!$/, (_, db, c) => `Đơn vị đào hầm bị đánh thức bởi tiếng ồn ${db} dB tại (${c})!`],
  [/^(.+) breached HQ for (\d+) integrity! \((\d+)\/(\d+)\)$/, (_, l, d, h, m) => `${trLbl(l)} đánh vào HQ gây ${d} sát thương! (${h}/${m})`],
  [/^Wave (\d+) cleared! Awaiting solvency & compliance sign-off\.$/, (_, w) => `Đã vượt qua Đợt ${w}! Chờ xác nhận tài chính & tuân thủ.`],
  [/^Wave (\d+) cleared! Next wave in (\d+)s\.$/, (_, w, s) => `Đã dọn xong Đợt ${w}! Đợt tiếp theo sau ${s}s.`],

  // Logistics
  [/^(.+) recipe switched to (.+)\.$/, (_, s, a) => `${s} đã đổi công thức sang ${trLbl(a)}.`],
  [/^Placed (.+) at \((.+)\)( \[Φ([ABC])\])?\.$/, (_, l, c, _m, ph) => `Đã đặt ${trLbl(l)} tại (${c})${ph ? ` [Φ${ph}]` : ''}.`],
  [/^Rotated (.+) to dir (\d+)\.$/, (_, l, d) => `Đã xoay ${l} sang hướng ${d}.`],
  [/^Removed (.+) at \((.+)\)\.$/, (_, l, c) => `Đã tháo dỡ ${l} tại (${c}).`],
  [/^(.+) received mismatched (.+) while holding (.+)!$/, (_, s, a, b) => `${s} nhận sai loại đạn ${a} trong khi đang chứa ${b}!`],
  [/^Brass casing pileup at \((.+)\) slowing turret traverse\.$/, (_, c) => `Ùn ứ vỏ đạn đồng tại (${c}) làm chậm tốc xoay tháp.`],
  [/^Corpse\/scrap pile left at \((.+)\) — decay timer active\.$/, (_, c) => `Còn xác/phế liệu tại (${c}) — bộ đếm phân hủy đã chạy.`],
  [/^Slippery coolant puddle at \((.+)\) \((\d+)%\)\.$/, (_, c, p) => `Vũng dung dịch làm mát trơn trượt tại (${c}) (${p}%).`],
  [/^Drone (.+) launched -> (.+) \((\d+)x (.+)\)\.$/, (_, d, t, n, it) => `Phóng Drone ${d} → ${t} (${n}x ${it}).`],
  [/^Drone (.+) lost battery mid-air at \((.+)\)\.$/, (_, d, c) => `Drone ${d} cạn pin giữa không trung tại (${c}).`],
  [/^Drone (.+) delivered (\d+)x (.+)\.$/, (_, d, n, it) => `Drone ${d} đã giao ${n}x ${it}.`],
  [/^Mid-air collision between (.+) and (.+) in Z\+2 \((.+)\)!$/, (_, a, b, w) => `Va chạm trên không giữa ${a} và ${b} tại Z+2 (${trLbl(w)})!`],
  [/^Unburned corpses at \((.+)\) emitted toxic miasma!$/, (_, c) => `Xác chưa thiêu tại (${c}) đã phát tán chướng khí độc!`],

  // Power
  [/^(.+) reassigned to Phase ([ABC])\.$/, (_, l, p) => `${l} đã chuyển sang Pha ${p}.`],
  [/^(.+) breaker manually reset\.$/, (_, l) => `Đã đóng lại cầu dao ${l} thủ công.`],
  [/^(.+) dust buildup cleaned \(100% transmittance\)\.$/, (_, l) => `Đã lau sạch bụi trên ${l} (100% hiệu suất).`],
  [/^NUCLEAR MELTDOWN at \((.+)\)! Z=0 and Z=-1 destroyed within 3-tile radius\.$/, (_, c) => `TAN CHẢY HẠT NHÂN tại (${c})! Z0 và Z-1 bị phá hủy trong bán kính 3 ô.`],
  [/^(.+) exhausted fuel hopper — offline!$/, (_, l) => `${l} đã cạn nhiên liệu — ngừng hoạt động!`],
  [/^(.+) blades sheared in ([\d.]+) m\/s gust!$/, (_, l, v) => `${l} bị gãy cánh do gió giật ${v} m/s!`],
  [/^\[GRACE\] Reactor core (\d+)°C — meltdown paused during intro wave!$/, (_, t) => `[ÂN HẠN] Lõi lò phản ứng ${t}°C — tạm hoãn tan chảy ở đợt giới thiệu!`],
  [/^REACTOR CRITICAL: Core (\d+)°C — meltdown in (\d+)s!$/, (_, t, s) => `LÒ PHẢN ỨNG NGUY KỊCH: Lõi ${t}°C — tan chảy sau ${s}s!`],
  [/^(.+) auto-relay reset breaker\.$/, (_, l) => `Rơ-le tự động đã đóng lại cầu dao ${l}.`],
  [/^\[GRACE T2\] Sector ([ABC]) imbalance (\d+)% — soft dip instead of breaker trip during intro wave\.$/, (_, s, i) => `[ÂN HẠN B2] Khu ${s} lệch pha ${i}% — chỉ giảm áp nhẹ ở đợt giới thiệu.`],
  [/^Breaker ([ABC]) TRIPPED: Phase imbalance (\d+)% \((.+)\)!$/, (_, s, i, p) => `Cầu dao ${s} ĐÃ NGẮT: Lệch pha ${i}% (${p})!`],
  [/^\[GRACE T2\] Sector ([ABC]) overload warning \(([\d.]+) kW\)\.$/, (_, s, kw) => `[ÂN HẠN B2] Cảnh báo quá tải Khu ${s} (${kw} kW).`],
  [/^Breaker ([ABC]) TRIPPED: Overload ([\d.]+) kW > ([\d.]+) kW rating!$/, (_, s, l, r) => `Cầu dao ${s} ĐÃ NGẮT: Quá tải ${l} kW > định mức ${r} kW!`],
  [/^Brownout \((\d+)V\) forced 10s BIOS reboot on (.+)!$/, (_, v, l) => `Sụt áp (${v}V) buộc ${l} khởi động lại BIOS 10s!`],
  [/^Grid brownout detected! Demand ([\d.]+) kW vs Gen ([\d.]+) kW\.$/, (_, d, g) => `Phát hiện sụt áp lưới! Tải ${d} kW so với Phát ${g} kW.`],
  [/^Phase imbalance (\d+)% \(>20%\)$/, (_, p) => `Lệch pha ${p}% (>20%)`],
  [/^Overload ([\d.]+)\/([\d.]+) kW$/, (_, a, b) => `Quá tải ${a}/${b} kW`],

  // Staff
  [/^Hired (.+) \((.+)\) — \$(\d+)\/wave( \[grant\])?\.$/, (_, n, r, w, g) => `Đã tuyển ${n} (${trLbl(r)}) — $${w}/đợt${g ? ' [trợ cấp]' : ''}.`],
  [/^Terminated (.+) \((.+)\); union tension now (\d+)%\.$/, (_, n, r, t) => `Đã sa thải ${n} (${r}); căng thẳng công đoàn hiện ${t}%.`],
  [/^Assigned (.+) -> (.+)\.$/, (_, n, s) => `Đã phân công ${n} → ${s}.`],
  [/^Espresso bar topped up to (\d+)%\. Staff morale ticking up\.$/, (_, p) => `Đã châm đầy Espresso lên ${p}%. Tinh thần nhân sự đang tăng.`],
  [/^Sector (.+): (.+) spilled triple-shot latte on Optics Mk-II! Accuracy -14% for 25s\.$/, (_, sec, n) => `Khu ${sec}: ${n} làm đổ latte 3 shot lên Kính ngắm! Chính xác -14% trong 25s.`],
  [/^(.+) spilled coffee on control console; stress \+12\.$/, (_, n) => `${n} làm đổ cà phê lên bàn điều khiển; căng thẳng +12.`],
  [/^UNION STRIKE! "(.+)" — (\d+) tower\(s\) shut down pending negotiation\.$/, (_, r, n) => `ĐÌNH CÔNG! "${r}" — ${n} tháp pháo tạm ngừng chờ thương lượng.`],
  [/^Union contract ratified \(\$(\d+)\)! Strike ended; towers returning online\.$/, (_, c) => `Đã ký thỏa ước công đoàn ($${c})! Kết thúc đình công; các tháp hoạt động lại.`],
  [/^Settled demand "(.+)" \(\$(\d+)\)\.$/, (_, id, c) => `Đã giải quyết yêu sách "${id}" ($${c}).`],
  [/^Suspicious contractor "(.+)" \((.+)\) clocked in without badge verification\.$/, (_, n, d) => `Nhà thầu khả nghi "${n}" (${d}) chấm công chưa xác minh thẻ.`],
  [/^COUNTER-INTEL: Ejected enemy spy "(.+)" \(disguised as (.+)\)!$/, (_, n, d) => `PHẢN GIÁN: Đã trục xuất gián điệp "${n}" (cải trang ${d})!`],
  [/^SABOTAGE: (.+) mysteriously reversed direction!$/, (_, l) => `PHÁ HOẠI: ${l} bất ngờ đảo ngược chiều chạy!`],
  [/^Wave (\d+) payroll disbursed: \$(\d+) \((\d+) staff\)\.$/, (_, w, p, n) => `Đã trả lương Đợt ${w}: $${p} (${n} nhân sự).`],
  [/^PAYROLL SHORTFALL \(\$(\d+)\)! Union tension spiked to (\d+)%\.$/, (_, p, t) => `TRẢ THIẾU LƯƠNG ($${p})! Căng thẳng công đoàn vọt lên ${t}%.`],
  [/^AI HALLUCINATION: Autonomous Core fed (.+) shell into (.+)!$/, (_, a, s) => `ẢO GIÁC AI: Lõi AI tự chủ nạp nhầm đạn ${a} vào ${s}!`],
  [/^HUMAN ERROR: (.+) \(caf (\d+)%\) loaded (.+) into (.+)!$/, (_, n, c, a, s) => `LỖI CON NGƯỜI: ${n} (caf ${c}%) nạp nhầm ${a} vào ${s}!`],
  [/^(.+) cleared jam on tower (.+)\.$/, (_, n, t) => `${n} đã gỡ kẹt cho tháp ${t}.`],
  [/^(.+) replaced sheared blades on (.+)\.$/, (_, n, s) => `${n} đã thay cánh bị gãy cho ${s}.`],

  // Towers
  [/^Placed (.+) at \((.+)\)( \(curing live\))?\.$/, (_, l, c, cur) => `Đã đổ ${trLbl(l)} tại (${c})${cur ? ' (đang ninh kết)' : ''}.`],
  [/^COLLAPSE at \((.+)\): (.+)$/, (_, c, r) => `SẬP THÁP tại (${c}): ${r}`],
  [/^Assembled (.+) \(([\d.]+)t, ([\d.]+) kW\) at \((.+)\)\.$/, (_, l, w, kw, c) => `Đã lắp ráp ${l} (${w}t, ${kw} kW) tại (${c}).`],
  [/^Repaired tower (.+) \(durability 100%, jam cleared\)\.$/, (_, id) => `Đã sửa tháp ${id} (độ bền 100%, hết kẹt).`],
  [/^MISFIRE EXPLOSION on (.+): (.+) \((.+)\)!$/, (_, s, r, a) => `NỔ BUỒNG ĐẠN trên ${s}: ${r} (${a})!`],
  [/^BARREL JAM on (.+): (.+)$/, (_, s, r) => `KẸT NÒNG trên ${s}: ${r}`],
  [/^Wet Concrete cured at \((.+)\) — load rating now (\d+)t\.$/, (_, c, l) => `Bê tông tươi đã ninh kết tại (${c}) — chịu tải hiện ${l}t.`],
  [/^\[GRACE T1\] (.+) barrel overheating \((\d+)°C\) — melt lock delayed during intro wave\.$/, (_, s, t) => `[ÂN HẠN B1] Nòng ${s} đang quá nhiệt (${t}°C) — tạm hoãn khóa chảy ở đợt giới thiệu.`],
  [/^(.+) barrel MELTED at (\d+)°C!$/, (_, s, t) => `Nòng ${s} đã CHẢY ở ${t}°C!`],
  [/^(.+) suffered wear failure \(0% durability\)!$/, (_, s) => `${s} hỏng do mài mòn (0% độ bền)!`],

  // Unlocks
  [/^TIER (\d+) UNLOCKED: (.+) — (.+)$/, (_, t, title, grant) => `ĐÃ MỞ BẬC ${t}: ${trLbl(title)} — ${grant}`],
  [/^Form 88-B Extension approved \((.+)\): next tier delayed 1 wave \((\d+)\/3 used\)\.$/, (_, c, n) => `Đã duyệt đơn 88-B (${c === '2 Stamps' ? '2 Con dấu' : c}): hoãn bậc tiếp theo 1 đợt (${n}/3 đã dùng).`],
  [/^HQ Integrity below 40% \((\d+)\/(\d+)\) — next tier auto-delayed 1 wave\.$/, (_, a, b) => `Độ bền HQ dưới 40% (${a}/${b}) — tự động hoãn bậc tiếp theo 1 đợt.`],
  [/^Tier (\d+) already unlocked$/, (_, t) => `Bậc ${t} đã được mở khóa`]
];

export function translateMessageVi(msg) {
  if (!msg || typeof msg !== 'string') return msg;
  if (EXACT[msg]) return EXACT[msg];
  for (const [re, fn] of PATTERNS) {
    const m = msg.match(re);
    if (m) return fn(...m);
  }
  return msg;
}
