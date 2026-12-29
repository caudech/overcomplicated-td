// src/i18n/vi_data.js — Vietnamese translations for data.js registries and unlocks.js tiers.
// Keeps canonical technical terms/abbreviations (FMJ, AP, EMP, LN2, U235, SCRAM, EPA, OSHA, Hz, dB, kW, etc.) where natural.

export const VI_RESOURCES = {
  credits: { label: 'Tín dụng' },
  scrapIron: { label: 'Sắt phế liệu' },
  refinedCopper: { label: 'Đồng tinh luyện' },
  enrichedUranium: { label: 'Uranium làm giàu' },
  coolantL: { label: 'Dung dịch làm mát' },
  liquidNitrogenL: { label: 'Nitơ lỏng (LN2)' },
  stamps: { label: 'Con dấu hành chính' },
  batteryKwh: { label: 'Lưu trữ ắc quy' },
  bandwidthMbps: { label: 'Băng thông mạng' }
};

export const VI_SURFACES = {
  bedrock: { label: 'Đá gốc' },
  dirt: { label: 'Đất nền sâu' },
  conduit_trench: { label: 'Rãnh cáp ngầm' },
  geothermal_vent: { label: 'Lỗ địa nhiệt' },
  water_main: { label: 'Hành lang ống nước chính' },
  soil: { label: 'Đất thường' },
  mud: { label: 'Bãi bùn' },
  gravel: { label: 'Sỏi' },
  concrete: { label: 'Bệ bê tông' },
  asphalt: { label: 'Đường nhựa' },
  water: { label: 'Mặt nước' },
  ice: { label: 'Mặt băng' },
  crater: { label: 'Hố nổ' },
  air: { label: 'Không khí trống' },
  scaffolding: { label: 'Giàn giáo thép' },
  bridge_span: { label: 'Nhịp cầu' },
  sniper_deck: { label: 'Bệ bắn tỉa' },
  conveyor_bridge: { label: 'Cầu băng chuyền' },
  airspace: { label: 'Vùng không phận' }
};

export const VI_SEASONS = {
  spring: { label: 'Xuân', short: 'XUÂN' },
  summer: { label: 'Hạ', short: 'HẠ' },
  autumn: { label: 'Thu', short: 'THU' },
  winter: { label: 'Đông', short: 'ĐÔNG' }
};

export const VI_WEATHER = {
  clear: { label: 'Quang đãng' },
  rain: { label: 'Mưa lớn' },
  fog: { label: 'Sương mù dày' },
  acid_rain: { label: 'Mưa axit' },
  heatwave: { label: 'Nắng nóng gay gắt' },
  blizzard: { label: 'Bão tuyết' },
  solar_flare: { label: 'Bão từ Mặt Trời' }
};

export const VI_AMMO = {
  fmj: { label: 'Đạn FMJ thường' },
  ap: { label: 'Đạn xuyên giáp (AP)' },
  hollow_point: { label: 'Đạn đầu rỗng' },
  incendiary: { label: 'Đạn cháy' },
  cryo: { label: 'Đạn đông lạnh (Cryo)' },
  emp: { label: 'Tụ điện EMP' },
  acid: { label: 'Ống axit' },
  silver: { label: 'Đạn bạc' },
  sonic: { label: 'Đạn sóng âm' },
  antimatter: { label: 'Viên phản vật chất' },
  shrapnel: { label: 'Đạn mảnh văng' },
  flak: { label: 'Đạn Flak hẹn giờ' }
};

export const VI_FOUNDATIONS = {
  wood: { label: 'Khung gỗ' },
  wet_concrete: { label: 'Bê tông tươi' },
  cured_concrete: { label: 'Bê tông đã ninh kết' },
  reinforced_steel: { label: 'Thép gia cường' },
  titanium: { label: 'Tấm Titanium' },
  shock_mounted: { label: 'Đế giảm chấn' }
};

export const VI_PARTS = {
  // Chassis
  light_tripod: { label: 'Chân máy nhẹ' },
  bunker: { label: 'Boongke bọc giáp' },
  rotary_pedestal: { label: 'Bệ xoay' },
  elevated_gantry: { label: 'Giàn nâng cao' },
  mobile_track: { label: 'Bánh xích cơ động' },
  subterranean_mortar: { label: 'Cối ngầm' },
  flak_rig: { label: 'Giàn Flak' },
  aa_battery: { label: 'Tổ hợp phòng không AA' },
  tesla_pylon: { label: 'Trụ Tesla' },
  rail_gantry: { label: 'Giàn pháo Ray' },
  // Barrels
  smoothbore: { label: 'Nòng trơn' },
  rifled_heavy: { label: 'Nòng rãnh xoắn hạng nặng' },
  twin_linked: { label: 'Nòng đôi liên kết' },
  gatling: { label: 'Gatling xoay' },
  coilgun: { label: 'Pháo điện từ Coilgun' },
  laser_diode: { label: 'Diode Laser' },
  cryo_nozzle: { label: 'Vòi phun Cryo' },
  sonic_horn: { label: 'Loa sóng âm' },
  chemical_sprayer: { label: 'Vòi phun hóa chất' },
  plasma_arc: { label: 'Hồ quang Plasma' },
  // Optics
  iron_sight: { label: 'Thước ngắm cơ' },
  low_light: { label: 'Quang học thiếu sáng' },
  thermal_ir: { label: 'Ảnh nhiệt IR' },
  ground_sonar: { label: 'Sonar xuyên đất' },
  active_radar: { label: 'Radar chủ động' },
  passive_acoustic: { label: 'Thu âm thụ động' },
  lidar_array: { label: 'Mảng Lidar' },
  satellite_uplink: { label: 'Liên kết vệ tinh' },
  // Cooling
  passive_fin: { label: 'Cánh tản nhiệt thụ động' },
  forced_fan: { label: 'Quạt cưỡng bức' },
  water_jacket: { label: 'Áo nước làm mát' },
  glycol_loop: { label: 'Vòng tuần hoàn Glycol' },
  ln2_cryo: { label: 'Máy lạnh LN2' },
  phase_change: { label: 'Tản nhiệt chuyển pha' },
  // Computers
  manual_crank: { label: 'Tay quay cơ' },
  analog_cam: { label: 'Cam analog' },
  relay_logic: { label: 'Mạch logic rơ-le' },
  cpu_8bit: { label: 'CPU điều khiển bắn 8-bit' },
  vector_asic: { label: 'ASIC vector' },
  ai_core: { label: 'Lõi AI thử nghiệm' },
  // Regulators
  direct_tap: { label: 'Đấu nối trực tiếp' },
  capacitor_bank: { label: 'Dàn tụ điện' },
  surge_arrestor: { label: 'Chống sét lan truyền' },
  step_down: { label: 'Biến áp hạ thế' },
  phase_balancer: { label: 'Bộ cân bằng pha' },
  isolated_ups: { label: 'UPS cách ly' }
};

export const VI_BUILDINGS = {
  hq_bunker: { label: 'Boongke chỉ huy HQ' },
  extractor: { label: 'Máy khai khoáng' },
  smelter: { label: 'Lò luyện kim' },
  ammo_press: { label: 'Máy dập đạn' },
  conveyor: { label: 'Băng chuyền' },
  pipe: { label: 'Ống dẫn làm mát' },
  fiber_cable: { label: 'Cáp quang dữ liệu' },
  power_line: { label: 'Đường dây 3 pha' },
  drone_pad: { label: 'Bãi sạc Drone' },
  diesel_gen: { label: 'Máy phát Diesel' },
  solar_array: { label: 'Pin mặt trời' },
  wind_turbine: { label: 'Tua-bin gió' },
  nuclear_reactor: { label: 'Lò phản ứng hạt nhân' },
  wireless_relay: { label: 'Trạm phát không dây' },
  sump_pump: { label: 'Bơm thoát nước ngầm' },
  janitor_bay: { label: 'Trạm robot vệ sinh' },
  incinerator: { label: 'Lò thiêu rác' },
  barricade: { label: 'Rào chắn bê tông' },
  bridge_span: { label: 'Nhịp cầu trên cao' },
  basic_turret: { label: 'Tháp pháo cơ bản (Mk-I)' },
  operator_desk: { label: 'Trạm điều khiển' }
};

export const VI_REACTIONS = {
  water_electricity: {
    label: 'Phóng điện liên hoàn',
    effect: 'Phóng hồ quang qua các ô ướt, gây sát thương địch và làm chập tháp không nối đất'
  },
  oil_fire: {
    label: 'Hỏa hoạn dữ dội',
    effect: 'Lửa lớn kèm khói đen làm mù cảm biến quang và tạo luồng gió nóng bốc lên'
  },
  acid_steel: {
    label: 'Khí ăn mòn',
    effect: 'Tỏa hơi ăn mòn làm chảy giáp địch và hư hại băng chuyền/nòng pháo gần đó'
  },
  cryo_fire: {
    label: 'Sốc nhiệt vỡ mảnh',
    effect: 'Gây sát thương nổ kèm mảnh gốm văng sang các ô kế cận'
  },
  ice_heavy: {
    label: 'Trượt mất độ bám',
    effect: 'Đơn vị nặng trượt khỏi đường và đâm vào công trình lân cận'
  },
  smoke_laser: {
    label: 'Tán xạ tia Laser',
    effect: 'Làm suy giảm DPS tia laser và gây lãng phí điện năng'
  },
  gas_spark: {
    label: 'Nổ nhiên liệu-không khí',
    effect: 'Vụ nổ cực mạnh tạo hố nổ vĩnh viễn và mảnh vụn'
  },
  rain_acid: {
    label: 'Dòng chảy axit loãng',
    effect: 'Chảy xuống dốc theo địa hình và thấm vào nước ngầm Z-1'
  },
  sonic_cracked: {
    label: 'Sụp đổ kết cấu',
    effect: 'Phá vỡ móng yếu và nhịp cầu Z+1'
  },
  corpse_heat: {
    label: 'Bùng phát chướng khí',
    effect: 'Phân hủy thành đám mây độc làm tụt tinh thần nhân sự và có nguy cơ hồi sinh'
  }
};

export const VI_ENEMIES = {
  scout_buggy: { label: 'Xe trinh sát' },
  armored_truck: { label: 'Xe tải bọc thép' },
  heavy_tank: { label: 'Xe tăng công thành' },
  sapper_mole: { label: 'Đơn vị đào hầm ngầm' },
  recon_drone: { label: 'Drone trinh sát' },
  bomber_glider: { label: 'Máy bay ném mồi nhiễu' }
};

export const VI_ALTITUDE_BANDS = {
  low: { label: 'Thấp (30m)' },
  medium: { label: 'Trung bình (120m)' },
  high: { label: 'Cao (320m)' }
};

export const VI_ADAPTATION_GEAR = {
  faraday_cage: { label: 'Lồng Faraday' },
  ir_chaff: { label: 'Bộ phóng nhiễu IR' },
  acid_sealant: { label: 'Lớp phủ chống axit' },
  earplugs: { label: 'Nút tai cách âm' },
  spiked_treads: { label: 'Xích gai đi băng' },
  thermal_blanket: { label: 'Chăn cách nhiệt' },
  respirators: { label: 'Mặt nạ phòng độc CBRN' }
};

export const VI_NEUTRALS = {
  refugee_van: { label: 'Xe tị nạn dân sự' },
  merchant_convoy: { label: 'Đoàn xe thương nhân' },
  epa_inspector: { label: 'Thanh tra môi trường EPA' },
  safety_auditor: { label: 'Kiểm toán an toàn OSHA' },
  protester_group: { label: 'Nhóm biểu tình môi trường' }
};

export const VI_STAFF_ROLES = {
  operator: {
    label: 'Vận hành tháp pháo',
    duties: 'Điều khiển vũ khí, nạp đạn, bắt mục tiêu radar',
    mistakeRisk: 'Nạp nhầm đạn hoặc bắn trượt khi thiếu caffeine'
  },
  mechanic: {
    label: 'Thợ cơ khí bảo trì',
    duties: 'Sửa nòng mòn, vá móng, bịt rò rỉ đường ống',
    mistakeRisk: 'Quên cờ lê lực, tạm thời tăng độ mài mòn'
  },
  logistics_tech: {
    label: 'Kỹ thuật viên hậu cần',
    duties: 'Cân bằng băng chuyền, điều phối drone, kiểm tra phễu đạn',
    mistakeRisk: 'Đẩy nhầm lô đạn lên băng chuyền chính'
  },
  janitor: {
    label: 'Nhân viên vệ sinh / Hazmat',
    duties: 'Quét vỏ đạn đồng, lau dung dịch làm mát, thu dọn xác',
    mistakeRisk: 'Chỉ đặt biển sàn trơn mà không chịu lau'
  },
  security: {
    label: 'An ninh / Phản gián',
    duties: 'Quét gián điệp cải trang và phát hiện phá hoại băng chuyền',
    mistakeRisk: 'Báo động giả với thực tập sinh vô tội'
  },
  lawyer: {
    label: 'Luật sư doanh nghiệp',
    duties: 'Trì hoãn kiện tụng, giảm phạt EPA, đóng dấu giấy phép nhanh hơn',
    mistakeRisk: 'Tính tiền tăng ca ngay cả lúc tạm nghỉ yên bình'
  }
};

export const VI_PERMITS = {
  zone_permit: {
    label: 'Giấy phép khu công nghiệp',
    effect: 'Cho phép mở rộng xây dựng sang các phân khu mới trên bản đồ'
  },
  heavy_weapon: {
    label: 'Giấy phép vũ khí hạng nặng',
    effect: 'Cho phép lắp đặt đạn AP, đạn cháy, giàn pháo Ray và Plasma'
  },
  hazmat_waiver: {
    label: 'Miễn trừ chất thải nguy hại',
    effect: 'Giảm tiền phạt EPA cho rò rỉ axit, dung dịch làm mát và khói độc'
  },
  noise_variance: {
    label: 'Giấy phép vượt ngưỡng tiếng ồn',
    effect: 'Nâng giới hạn tiếng ồn công trường từ 88 dB lên 104 dB'
  },
  overtime_exempt: {
    label: 'Miễn trừ quy định tăng ca',
    effect: 'Cho phép nhân sự làm thêm ca với mức kích động công đoàn thấp hơn'
  }
};

export const VI_COMMODITIES = {
  scrapIron: { label: 'Sắt phế liệu' },
  refinedCopper: { label: 'Đồng tinh luyện' },
  enrichedUranium: { label: 'Uranium làm giàu' },
  coolantL: { label: 'Dung dịch làm mát' },
  liquidNitrogenL: { label: 'Nitơ lỏng (LN2)' },
  coffeeBeans: { label: 'Hạt Espresso' },
  steelPlate: { label: 'Thép kết cấu' }
};

export const VI_BRANCHES = {
  Military: 'Quân sự',
  Logistics: 'Hậu cần',
  'Grid/Nuclear': 'Điện/Hạt nhân',
  'HR/AI': 'Nhân sự/AI',
  Legal: 'Pháp lý'
};

export const VI_TECH = {
  mil_rifling: { label: 'Rãnh xoắn chính xác', effect: '+12% tầm bắn & độ chính xác động học', tradeoff: '+4 dB tiếng ồn bắn' },
  mil_autoload: { label: 'Bộ nạp đạn lò xo', effect: '+20% tốc độ bắn', tradeoff: '+15% tồn đọng vỏ đạn' },
  mil_ballistics: { label: 'FCS bù gió', effect: '-50% sai số do gió', tradeoff: '+4 Mbps băng thông mỗi tháp' },
  mil_harmonics: { label: 'Bộ chỉnh hài khiên', effect: '+35% sát thương xuyên khiên', tradeoff: '+6 kW điện năng mỗi vũ khí' },
  mil_rail_gov: { label: 'Tụ pháo Ray ép xung', effect: '+30% DPS Coilgun/Plasma', tradeoff: '+25% nhiệt nòng & ứng suất giật' },

  log_belts: { label: 'Mô-tơ băng chuyền mô-men lớn', effect: '+35% tốc độ băng chuyền', tradeoff: '+12% điện năng băng chuyền' },
  log_hoppers: { label: 'Phễu đạn mở rộng', effect: '+50% sức chứa đạn tháp pháo', tradeoff: '+2t tải trọng móng' },
  log_drones: { label: 'Cánh quạt Drone sợi carbon', effect: '+25% kháng gió cho drone', tradeoff: 'Sát thương va chạm giữa không trung cao hơn' },
  log_roomba: { label: 'Máy quét vỏ đạn từ tính', effect: 'Gấp 2 lần tốc độ dọn vỏ đồng', tradeoff: 'Dễ phát sinh phạt mảnh vụn kim loại nhỏ' },
  log_maglev: { label: 'Băng chuyền từ trường trên cao', effect: 'Không ma sát + chạy êm', tradeoff: 'Dễ bị ảnh hưởng khi sụt áp phân khu' },

  grd_autorelay: { label: 'Rơ-le tự đóng lại', effect: 'Tự khôi phục cầu dao sau 6s', tradeoff: '10% nguy cơ phóng hồ quang chập mạch' },
  grd_copper: { label: 'Thanh cái đồng siêu cấp', effect: '-40% sụt áp I²R trên dây', tradeoff: '+15% chi phí đồng khi xây' },
  grd_windbrake: { label: 'Phanh gió khí động', effect: 'Ngăn gãy cánh tua-bin khi gió giật', tradeoff: '-12% công suất đỉnh tua-bin' },
  grd_xenon: { label: 'Vòng lọc Xenon', effect: '-50% tích tụ Xenon trong lò', tradeoff: '+18% tiêu thụ dung dịch làm mát' },
  grd_passive_scram: { label: 'SCRAM trọng lực thụ động', effect: 'Tự thả thanh điều khiển ở 880°C', tradeoff: 'Thời gian khóa khởi động lại lâu hơn' },

  hr_espresso: { label: 'Quầy Espresso hai nồi hơi', effect: '+35% hồi phục caffeine cho nhân sự', tradeoff: '+5% tỷ lệ thao tác lỗi do bồn chồn' },
  hr_ergo: { label: 'Ghế điều khiển công thái học', effect: '-30% tích tụ mệt mỏi', tradeoff: '+4% kỳ vọng lương' },
  hr_training: { label: 'Hội thảo chứng chỉ chéo', effect: 'Người vận hành tự gỡ kẹt nhẹ', tradeoff: 'Gián đoạn ngắn trong lúc đào tạo' },
  hr_polygraph: { label: 'Máy quét thẻ cổng', effect: '+45% khả năng phát hiện gián điệp', tradeoff: '-8 tinh thần do bị giám sát' },
  hr_auto_ai: { label: 'AI vận hành tự chủ', effect: 'Loại bỏ lỗi do mệt mỏi/thiếu caffeine', tradeoff: 'Ảo giác AI bắn nhầm + Thuế tự động hóa + Nguy cơ đình công' },

  leg_fasttrack: { label: 'Bàn đóng dấu bản sao carbon', effect: '-25% thời gian xét duyệt giấy phép', tradeoff: '+12% tần suất thanh tra' },
  leg_lobby: { label: 'Chuyên viên vận động tiếng ồn', effect: '+10 dB trần tiếng ồn hợp pháp', tradeoff: 'Trừ uy tín nặng hơn khi xảy ra sự cố' },
  leg_shell_co: { label: 'Môi giới thuế quan hải ngoại', effect: '-4% thuế nhập khẩu thị trường', tradeoff: 'Tăng giám sát từ SEC/EPA' },
  leg_arbitration: { label: 'Điều khoản trọng tài bắt buộc', effect: '-40% bồi thường kiện dân sự', tradeoff: '-10 trần uy tín tối đa' }
};

export const VI_OVERLAYS = {
  standard: { label: 'Góc nhìn chuẩn', short: 'STD', desc: 'Địa hình 2.5D, công trình, bóng đổ và thời tiết thực tế' },
  power: { label: 'Lưới điện & Pha (A/B/C)', short: 'PWR', desc: 'Đường dây pha A (đỏ), B (vàng), C (xanh) & sụt áp' },
  thermal: { label: 'Nhiệt / Hồng ngoại', short: 'TMP', desc: 'Nhiệt độ bề mặt, lỗ địa nhiệt và phát xạ IR máy phát' },
  acoustic: { label: 'Tiếng ồn âm học', short: 'dB', desc: 'Độ lan truyền tiếng ồn so với trần 88 dB thành phố' },
  moisture: { label: 'Độ ẩm / Ngập lụt', short: 'H2O', desc: 'Độ bão hòa đất, nước mưa chảy tràn, băng và phạm vi bơm' },
  network: { label: 'Độ trễ mạng / Ping', short: 'NET', desc: 'Vùng phủ trạm phát, ping và rớt gói do bão từ' },
  pollution: { label: 'Ô nhiễm / Khói / Khí độc', short: 'AQI', desc: 'Khí thải diesel, khí độc, sương axit và khói đen' },
  load: { label: 'Ứng suất tải trọng móng', short: 'LOD', desc: 'Tỷ lệ tải kết cấu so với giới hạn chịu tải của móng' },
  los: { label: 'Bóng khuất tầm nhìn (LOS)', short: 'LOS', desc: 'Điểm tầm nhìn theo độ cao, tháp pháo và sương mù' },
  debris: { label: 'Mật độ vỏ đạn / Xác', short: 'WST', desc: 'Vỏ đồng tích tụ, xác địch và mảnh vỡ vụ nổ' },
  flow: { label: 'Trường dòng tìm đường', short: 'FLW', desc: 'Gradient khoảng cách Dijkstra và mũi tên hướng về HQ' },
  adaptation: { label: 'Hồ sơ thích nghi của địch', short: 'ADP', desc: 'Dự báo trang bị khắc chế và tỷ lệ kháng ở đợt tới' }
};

export const VI_PRESETS = {
  starter_site: {
    label: 'Khu khởi đầu có sẵn dây',
    description: 'Đã vận hành sẵn 1 Máy khai khoáng, Lò luyện, Máy dập đạn, chuỗi Băng chuyền, Máy phát Diesel, Trạm phát, móng ninh kết, 1 nhân sự vận hành và 1 Tháp pháo cơ bản.'
  },
  blank_lot: {
    label: 'Đất trống',
    description: 'Khu công nghiệp đã san lấp kèm thêm ngân sách, vật liệu và Con dấu hành chính. Tự xây từ đầu.'
  }
};

export const VI_UNLOCK_TIERS = {
  0: {
    title: 'Tác chiến vành đai cơ bản',
    summary: 'Xây dựng bề mặt cơ bản, băng chuyền, đạn FMJ, vỏ đạn đồng và địch mặt đất tiêu chuẩn.',
    demoAssetDesc: 'Khu khởi đầu hoạt động trên nguồn điện Bậc 0 ổn định.'
  },
  1: {
    title: 'Móng, Nhiệt & Hạ tầng ngầm',
    summary: 'Ninh kết bê tông, kiểm tra chịu tải, nhiệt/mòn nòng, tầng Z-1, ống làm mát và Nhân sự vệ sinh/Cơ khí.',
    demoAssetDesc: 'Cấp miễn phí 1 Nhân viên vệ sinh (hoặc Cơ khí nếu đã có) cho công trường.'
  },
  2: {
    title: 'Lưới điện 3 pha, Thời tiết & Drone',
    summary: 'Cân bằng 3 pha AC/DC, cầu dao phân khu, sụt áp, điện mặt trời/gió, thời tiết động, drone Z+2, ắc quy & băng thông.',
    demoAssetDesc: 'Cấp miễn phí 1 Pin mặt trời + 25 kWh ắc quy dự phòng (hoặc Bãi sạc + Drone).'
  },
  3: {
    title: 'Lắp ráp mô-đun, Khiên & Hóa học',
    summary: 'Lắp ráp tháp 6 phần, đủ 12 loại đạn, kẹt đạn sai cỡ, cầu Z+1, địch bay, khiên tần số Hz, thích nghi & 10 phản ứng.',
    demoAssetDesc: 'Giao lô đạn AP mẫu (+12 AP) & mở khóa núm chỉnh tần số hài khiên Hz.'
  },
  4: {
    title: 'Nhân sự, Công đoàn, Pháp lý & Giao thông chung',
    summary: 'Đủ 6 vai trò nhân sự, lỗi con người, đình công công đoàn, giấy phép, quy chuẩn ồn/carbon EPA và xe dân sự.',
    demoAssetDesc: '1 lượt miễn phạt EPA giới thiệu + 4 Con dấu hành chính.'
  },
  5: {
    title: 'Phân hạch hạt nhân, Thị trường & Gián điệp',
    summary: 'Vật lý lò phản ứng hạt nhân, sàn hàng hóa, vay ngân hàng, địch đào hầm và gián điệp cải trang.',
    demoAssetDesc: 'Đổ sẵn miễn phí 1 móng Titanium cho lò phản ứng tại (14,10).'
  },
  6: {
    title: 'Leo thang tối đa: Công nghệ, Bão từ & Lực lượng thực thi',
    summary: 'Đủ 24 nút cây công nghệ kèm phí bản quyền, bão từ Mặt Trời, mưa axit và đơn vị Thi hành pháp luật.',
    demoAssetDesc: '+6 Con dấu hành chính hỗ trợ nghiên cứu nút công nghệ Bậc 6 đầu tiên.'
  }
};

export const VI_LEGAL_TIERS = {
  standard: 'tiêu chuẩn',
  licensed: 'cần giấy phép',
  restricted: 'hạn chế',
  banned: 'bị cấm',
  variance: 'cần miễn trừ'
};

export const VI_DAMAGE_TYPES = {
  kinetic: 'động học',
  fire: 'lửa',
  cryo: 'băng (cryo)',
  emp: 'EMP',
  acid: 'axit',
  sonic: 'sóng âm',
  energy: 'năng lượng',
  laser: 'laser',
  ice: 'băng trượt',
  gas: 'khí độc'
};
