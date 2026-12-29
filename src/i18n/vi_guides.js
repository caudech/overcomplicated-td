// src/i18n/vi_guides.js — Vietnamese translations for all 49 INCIDENT_GUIDES, TIER_BRIEFING_BULLETS, and TAB_MANUAL_INTRO.

export const VI_INCIDENT_GUIDES = {
  casing_pileup: {
    title: 'Ùn ứ vỏ đạn đồng',
    what: 'Vỏ đạn đã bắn đang chất đống trên ô đặt pháo và làm chậm tốc độ xoay tháp.',
    why: 'Vũ khí tốc độ bắn cao đẩy vỏ đồng ra sau mỗi phát. Không dọn dẹp sẽ tăng ma sát và bị phạt.',
    fix: 'Thuê Nhân viên vệ sinh/Hazmat ở HR, xây Trạm robot vệ sinh, hoặc quét thủ công ô đang chọn ở Logist.'
  },
  coolant_leak: {
    title: 'Rò rỉ vũng dung dịch làm mát',
    what: 'Dung dịch làm mát đọng thành vũng trên sàn, tạo mối nguy trơn trượt và dẫn điện.',
    why: 'Ống vỡ, sốc nhiệt hoặc phá hoại làm rò rỉ dung dịch. Vũng nước/dung dịch sẽ dẫn tia hồ quang điện.',
    fix: 'Điều Nhân viên vệ sinh, đặt Bơm thoát nước ngầm gần đó, hoặc lau sạch ô bị rò rỉ trong tab Logist.'
  },
  corpse_dropped: {
    title: 'Xác & Phế liệu chưa thu dọn',
    what: 'Đơn vị mặt đất bị hạ để lại xác/đống phế liệu kèm bộ đếm phân hủy.',
    why: 'Xác chưa thiêu sẽ phân hủy khi nóng thành đám mây chướng khí độc, làm tụt tinh thần và bị EPA phạt.',
    fix: 'Dọn qua Logist/Nhân viên vệ sinh hoặc xây Lò thiêu rác để xử lý rác hữu cơ trước khi phân hủy.'
  },
  ammo_mismatch_queued: {
    title: 'Đưa nhầm loại đạn vào hàng chờ',
    what: 'Băng chuyền hoặc drone cố nạp sai loại đạn vào phễu của tháp pháo.',
    why: 'Mỗi loại nòng chỉ nhận một số cỡ đạn nhất định. Nạp nhầm sẽ gây kẹt hoặc nổ trong buồng đạn.',
    fix: 'Chỉnh công thức Máy dập đạn khớp với nòng ở Logist, hoặc tra bảng Đạn & Nòng trong Sổ tay.'
  },
  drone_battery_depleted: {
    title: 'Drone cạn pin giữa không trung',
    what: 'Một drone giao hàng ở tầng Z+2 hết pin giữa đường và dừng khựng trên bản đồ.',
    why: 'Gió ngược mạnh, lộ trình xa và dự trữ ắc quy lưới thấp khiến drone hao pin nhanh hơn dự kiến.',
    fix: 'Chuyển sang Z+2 để xem đường bay, xây thêm Bãi sạc Drone gần tháp pháo và tăng dự trữ ắc quy.'
  },
  drone_collision: {
    title: 'Va chạm Drone trên không',
    what: 'Hai drone tiếp tế va chạm nhau ở không phận Z+2 khi gió mạnh hoặc tắc nghẽn.',
    why: 'Gió giật đẩy drone lệch khỏi đường bay chuẩn. Phóng dồn dập không giãn cách rất dễ đâm nhau.',
    fix: 'Giãn cách các lần phóng thủ công, xây Bãi sạc Drone gần hơn và theo dõi tốc độ gió khi có bão.'
  },
  breaker_tripped: {
    title: 'Nhảy cầu dao phân khu',
    what: 'Cầu dao phân khu đã ngắt, cắt điện toàn bộ công trình và tháp pháo trong khu đó.',
    why: 'Tổng tải vượt định mức HOẶC lệch 3 pha (ΦA/ΦB/ΦC) vượt quá 20% (tối thiểu 15 kW).',
    fix: 'Mở Grid/Nuc, cân bằng lại công trình giữa ΦA/ΦB/ΦC dưới 20%, rồi bấm RESET CẦU DAO (hoặc bật TỰ ĐỘNG).'
  },
  brownout: {
    title: 'Sụt áp lưới điện',
    what: 'Điện áp phân khu tụt dưới mức định danh do nhu cầu vượt quá sản lượng phát.',
    why: 'Vũ khí hạng nặng, lò luyện hoặc điện mặt trời giảm ban đêm/trời mưa làm cạn ắc quy và kéo tụt áp.',
    fix: 'Xây thêm Diesel/Mặt trời/Gió, tiếp nhiên liệu cho máy phát cạn, hoặc giảm tải các phân khu phụ.'
  },
  bios_reboot: {
    title: 'Khởi động lại BIOS cưỡng bức (10s)',
    what: 'Công trình dùng điện bị sụt áp sâu (< 0.78V) và kẹt vào chu kỳ khởi động lại BIOS 10 giây.',
    why: 'CPU điều khiển bắn hiện đại (Rơ-le/8-bit/ASIC/AI) sẽ sập nguồn khi áp dưới 78% nếu không có UPS.',
    fix: 'Ổn định áp trên 0.78V ở Grid/Nuc, hoặc lắp Dàn tụ điện / UPS cách ly cho các tháp quan trọng.'
  },
  generator_no_fuel: {
    title: 'Máy phát Diesel cạn nhiên liệu',
    what: 'Một Máy phát Diesel đã đốt hết nhiên liệu trong phễu và tụt về 0 kW.',
    why: 'Từ Bậc 2 trở đi, máy phát diesel tiêu hao nhiên liệu liên tục và ngừng ngay khi cạn.',
    fix: 'Xây ngay Pin mặt trời, Tua-bin gió hoặc thêm máy phát để tránh sụt áp dây chuyền.'
  },
  blade_shear: {
    title: 'Gãy cánh Tua-bin gió',
    what: 'Một cơn gió giật mạnh (> 7.2 m/s) đã làm gãy rời cánh của Tua-bin gió.',
    why: 'Bão tuyết và gió giật quay rô-to không được bảo vệ vượt ngưỡng kết cấu, khiến công suất về 0 kW.',
    fix: 'Cho Thợ cơ khí sửa tua-bin hỏng, hoặc mở khóa công nghệ "Phanh gió khí động" ở nhánh Điện/Hạt nhân.'
  },
  reactor_overheat: {
    title: 'Lõi lò phản ứng quá nhiệt',
    what: 'Nhiệt độ lõi vượt 950°C — đồng hồ đếm ngược 10 giây tới tan chảy đang chạy.',
    why: 'Thanh điều khiển rút quá thấp, cạn dung dịch làm mát hoặc đóng van khiến nhiệt phân hạch mất kiểm soát.',
    fix: 'Bấm SCRAM khẩn cấp ngay trên thanh trên hoặc Grid/Nuc, kéo Thanh điều khiển lên 100% và mở Van làm mát 100%.'
  },
  reactor_scram: {
    title: 'Đã kích hoạt SCRAM khẩn cấp',
    what: 'Thanh điều khiển thả sập xuống 100% và van làm mát mở hết cỡ, đưa công suất lò về 0 kW.',
    why: 'SCRAM chặn phản ứng dây chuyền trước khi tan chảy, nhưng gây ngộ độc Xenon và mất nguồn điện hạt nhân.',
    fix: 'Chờ nhiệt độ lõi hạ về mức an toàn, kiểm tra trữ lượng làm mát và dùng nguồn dự phòng khi khởi động lại.'
  },
  reactor_meltdown: {
    title: 'Sự cố tan chảy hạt nhân',
    what: 'Lõi vượt 1200°C hoặc hết đếm ngược 10s — phá hủy tầng Z0 và Z-1 trong bán kính 3 ô.',
    why: 'Độ phản ứng mất kiểm soát khi thiếu làm mát hoặc không SCRAM kịp thời dẫn tới sụp đổ lõi thảm khốc.',
    fix: 'Kiểm tra thiệt hại nhiệt, cô lập phân khu hỏng và khôi phục điện dự phòng từ các máy phát còn nguyên.'
  },
  tower_collapsed: {
    title: 'Sụp đổ kết cấu tháp pháo',
    what: 'Một tháp pháo sập dưới chính trọng lượng hoặc độ giật của nó, hóa thành mảnh vỡ.',
    why: 'Tổng trọng lượng mô-đun vượt maxLoadTons của móng, hoặc bắn trên bê tông tươi/khung gỗ làm vỡ bệ.',
    fix: 'Luôn đổ Bê tông ninh kết (42t), Thép gia cường (78t) hoặc Titanium (135t) trước khi lắp tháp nặng.'
  },
  wrong_ammo_misfire: {
    title: 'Nổ đạn sai cỡ trong nòng',
    what: 'Viên đạn không tương thích phát nổ trong buồng đạn, làm kẹt tháp và mất 24% độ bền.',
    why: 'Loại đạn được cấp qua băng chuyền, drone hoặc lỗi người/AI không nằm trong danh sách hỗ trợ của nòng.',
    fix: 'Xem bảng Đạn & Nòng trong Sổ tay, đổi công thức Máy dập đạn rồi bấm SỬA / GỠ KẸT ở tab Parts.'
  },
  barrel_jam: {
    title: 'Kẹt nòng vũ khí',
    what: 'Một tháp pháo bị kẹt giữa lúc giao tranh và ngừng bắn cho đến khi được xử lý.',
    why: 'Đạn sai cỡ, bám bẩn hoặc bắn cường độ cao khi mòn dễ làm khóa cơ cấu điểm hỏa.',
    fix: 'Chọn tháp bị kẹt và bấm SỬA / GỠ KẸT ở tab Parts, hoặc duy trì Thợ cơ khí bảo trì.'
  },
  barrel_melted: {
    title: 'Chảy nòng & Bó kẹt',
    what: 'Nhiệt độ nòng chạm 240°C và chảy dính lại, khiến tháp ngừng hoạt động.',
    why: 'Bắn liên tục đạn nhiệt cao (đạn cháy, plasma, phản vật chất) vượt quá khả năng của bộ tản nhiệt.',
    fix: 'Sửa/thay nòng ở tab Parts, nâng cấp Làm mát (Áo nước / Glycol / LN2) và tránh ép nhiệt quá mức.'
  },
  tower_worn_out: {
    title: 'Hỏng do mài mòn (0%)',
    what: 'Một tháp pháo chạm 0% độ bền và bị khóa không thể khai hỏa.',
    why: 'Mỗi phát bắn đều gây mài mòn nòng. Nòng xoay và plasma hao độ bền rất nhanh nếu không bảo trì.',
    fix: 'Bấm SỬA / GỠ KẸT trong tab Parts hoặc thuê Thợ cơ khí để sửa tự động tại hiện trường.'
  },
  sapper_awakened: {
    title: 'Đánh thức đơn vị đào hầm ngầm',
    what: 'Tiếng ồn lớn trên bề mặt đã đánh thức địch đào hầm đang di chuyển ở tầng Z-1.',
    why: 'Pháo nặng, gatling và máy phát diesel truyền rung chấn dB cao thẳng xuống tầng đất ngầm.',
    fix: 'Chuyển sang Z-1 và lớp phủ Tiếng ồn để theo dõi mục tiêu ngầm; dùng vũ khí êm hơn hoặc Sonar xuyên đất.'
  },
  wave_adaptation: {
    title: 'Địch thích nghi khắc chế',
    what: 'Kẻ địch đã phân tích loại sát thương gần đây của bạn và trang bị đồ kháng tương ứng ở đợt tới.',
    why: 'Phụ thuộc quá mức vào một hệ sát thương (EMP, laser, axit, âm thanh, cryo) sẽ kích hoạt lồng Faraday, mồi nhiễu, lớp phủ chống axit...',
    fix: 'Kiểm tra tab Intel / lớp phủ Thích nghi và đa dạng hóa sát thương (động học, năng lượng, nhiệt, hóa học).'
  },
  neutral_entered: {
    title: 'Phương tiện trung lập đi vào đường',
    what: 'Xe dân sự, thương nhân, thanh tra hoặc đoàn biểu tình vừa đi vào tuyến đường phòng thủ chung.',
    why: 'Đường công cộng chạy xuyên qua khu cứ. Đạn lan, khí độc và mảnh văng dễ gây thương vong cho họ.',
    fix: 'Giữ hỏa lực khi họ đi qua hoặc tránh phủ vùng nguy hiểm bừa bãi lên tuyến đường chung.'
  },
  neutral_hit_incident: {
    title: 'Sự cố pháp lý do bắn nhầm',
    what: 'Vũ khí phòng thủ bắn trúng đối tượng trung lập, gây phạt nặng, mất uy tín và bị kiện.',
    why: 'Đường chung khiến đoàn dân sự và thanh tra EPA/OSHA dễ dính đạn lạc, vụ nổ và hơi ăn mòn.',
    fix: 'Mở tab Legal để xử lý kiện tụng và uy tín. Bắn trúng thanh tra/người biểu tình có thể gọi đội Thi hành pháp luật.'
  },
  coffee_spill: {
    title: 'Đổ Espresso lên bảng điều khiển',
    what: 'Một nhân viên làm đổ latte 3 shot lên kính ngắm (-14% chính xác trong 25s).',
    why: 'Nhân sự kiệt sức hoặc thiếu caffeine rất dễ thao tác nhầm trong những đợt giao tranh căng thẳng.',
    fix: 'Luôn châm đầy bình Espresso trong HR/Union, quản lý độ mệt và đừng để caffeine tụt dưới 25%.'
  },
  wrong_ammo_loaded: {
    title: 'Lỗi con người: Nạp sai đạn',
    what: 'Nhân viên mệt mỏi hoặc thiếu caffeine đã nạp đạn không tương thích vào buồng pháo.',
    why: 'Khi caffeine < 25% hoặc mệt mỏi > 78%, nguy cơ nạp nhầm và đổ cà phê tăng vọt.',
    fix: 'Châm ngay bình Espresso trong HR và gỡ kẹt tháp pháo trước chu kỳ bắn tiếp theo.'
  },
  payroll_missed: {
    title: 'Trả thiếu lương nhân sự!',
    what: 'Không đủ tín dụng để trả lương cuối đợt — căng thẳng công đoàn tăng vọt.',
    why: 'Mỗi nhân viên lĩnh lương theo đợt. Nợ lương sẽ khiến công đoàn nổi giận và tiến tới đình công.',
    fix: 'Bán hàng tồn trong Market, vay nóng ngân hàng hoặc cắt giảm nhân sự nhàn rỗi ở HR/Union.'
  },
  union_formed: {
    title: 'Thành lập Công đoàn Local #404',
    what: 'Nhân sự phòng thủ đã lập Công đoàn Local #404 sau chuỗi ngày tụt tinh thần và bất mãn.',
    why: 'Tinh thần thấp kéo dài (< 42%), nợ lương hoặc ép ca quá mức làm căng thẳng công đoàn leo thang.',
    fix: 'Duy trì cà phê đầy đủ, trả lương đúng hạn và theo dõi căng thẳng công đoàn trước khi đình công nổ ra.'
  },
  union_strike_started: {
    title: 'Đình công đang diễn ra!',
    what: 'Nhân sự đình công bỏ việc và tắt các tháp pháo phụ trách cho đến khi yêu sách được đáp ứng.',
    why: 'Căng thẳng công đoàn, nợ lương hoặc tinh thần thấp đã đẩy Local #404 vượt ngưỡng bãi công.',
    fix: 'Mở HR/Union và bấm GIẢI QUYẾT MỌI YÊU SÁCH (hoặc từng mục) để tháp hoạt động lại.'
  },
  spy_infiltrated: {
    title: 'Phát hiện nhà thầu đáng ngờ',
    what: 'Một nhà thầu khả nghi chấm công mà chưa xác minh thẻ — có thể là gián điệp địch.',
    why: 'Từ Bậc 5, gián điệp cải trang sẽ xâm nhập nhân sự và định kỳ phá hoại băng chuyền, điện, làm mát hoặc cà phê.',
    fix: 'Mở Intel và bấm QUÉT PHẢN GIÁN (hoặc thuê An ninh/Phản gián) để vạch mặt và trục xuất gián điệp.'
  },
  spy_sabotage: {
    title: 'Phát hiện hành vi phá hoại!',
    what: 'Kẻ xâm nhập đã phá hoại thiết bị (đảo chiều băng chuyền, gây đoản mạch, xả làm mát hoặc pha decaf vào cà phê).',
    why: 'Gián điệp địch chưa bị phát hiện trong HR sẽ thực hiện phá hoại mỗi ~18 giây.',
    fix: 'Chạy ngay Quét phản gián ở Intel và thuê nhân sự An ninh để chặn tái xâm nhập.'
  },
  ai_hallucination: {
    title: 'AI tự chủ bị ảo giác',
    what: 'Lõi AI tự chủ tính sai giải pháp bắn và nạp nhầm đạn không tương thích vào tháp pháo.',
    why: 'Mở khóa "AI vận hành tự chủ" xóa lỗi mệt mỏi/caffeine nhưng sinh ra lỗi ảo giác AI định kỳ.',
    fix: 'Kiểm tra tháp bị ảnh hưởng ở tab Parts, gỡ kẹt và duy trì Thợ cơ khí để khắc phục nhanh.'
  },
  noise_fine: {
    title: 'Trát phạt tiếng ồn EPA',
    what: 'Tiếng ồn đỉnh tại công trường vượt trần dB thành phố và kích hoạt phạt tự động từ EPA.',
    why: 'Pháo nặng, gatling, loa sóng âm và máy phát diesel đẩy mức âm thanh vượt quá 88 dB.',
    fix: 'Xem lớp phủ Tiếng ồn, nộp Giấy phép vượt ngưỡng ồn (nâng trần lên 104 dB) ở Legal hoặc nghiên cứu Vận động tiếng ồn.'
  },
  inspection_failed: {
    title: 'Trượt thanh tra EPA/OSHA',
    what: 'Công trường trượt kiểm toán tuân thủ — bị phạt tiền và có thể dính Lệnh đình chỉ của tòa án.',
    why: 'Vi phạm gồm tiếng ồn quá mức, rác chưa dọn, rò rỉ axit/làm mát, thiếu giấy phép hoặc uy tín thấp.',
    fix: 'Mở Legal để dàn xếp lệnh đình chỉ, đóng dấu giấy phép còn thiếu và dọn rác/ô nhiễm trước lần kiểm tra tới.'
  },
  legal_enforcer_spawned: {
    title: 'Điều động Lực lượng Thi hành pháp luật',
    what: 'Một đơn vị Thi hành pháp luật bọc thép đã tiến vào chiến trường để cưỡng chế chế tài.',
    why: 'Tấn công thanh tra EPA/OSHA hoặc người biểu tình sẽ kích hoạt cưỡng chế vũ trang vào vành đai.',
    fix: 'Chuẩn bị hỏa lực xuyên giáp (chỉnh tần số khiên ở Override) và tránh làm hại người trung lập.'
  },
  loan_interest: {
    title: 'Tính lãi kép khoản vay',
    what: 'Khoản vay ngân hàng đang hoạt động vừa cộng lãi kép của đợt này vào dư nợ.',
    why: 'Các khoản vay khẩn cấp tính lãi suất phần trăm cộng dồn sau mỗi đợt cho đến khi trả hết.',
    fix: 'Mở Market để theo dõi dư nợ và tất toán sớm trước khi nợ phình to dẫn đến phá sản.'
  },
  automation_tax: {
    title: 'Thu Thuế tự động hóa',
    what: 'Thành phố vừa khấu trừ $160 Thuế tự động hóa do vận hành AI tự chủ.',
    why: 'Thay thế con người bằng AI sẽ kéo theo phụ phí định kỳ mỗi đợt bên cạnh rủi ro ảo giác.',
    fix: 'Tính trước khoản chi $160/đợt này trong ngân sách Market hoặc giữ dự trữ tín dụng an toàn.'
  },
  chem_water_electricity: {
    title: 'Phóng điện liên hoàn',
    what: 'Dòng điện phóng qua các ô ướt/rò rỉ làm mát, gây sát thương địch và chập thiết bị chưa nối đất.',
    why: 'Nước và dung dịch làm mát dẫn xung EMP/điện lan tới 4 ô kế cận.',
    fix: 'Luôn lau sạch chỗ rò rỉ và đặt Bơm thoát nước ngầm gần tháp pháo và trạm điện.'
  },
  chem_oil_fire: {
    title: 'Hỏa hoạn dầu dữ dội',
    what: 'Dầu bốc cháy thành đám lửa lớn tung cột khói đen lên không phận Z+2.',
    why: 'Dầu cháy làm mù cảm biến quang, tán xạ tia laser và tạo dòng nhiệt đối lưu bốc lên.',
    fix: 'Dùng quang học Ảnh nhiệt IR / Âm học / Radar xuyên khói và tránh bắn đạn cháy lên vũng nhiên liệu.'
  },
  chem_acid_steel: {
    title: 'Khí ăn mòn kim loại',
    what: 'Axit phản ứng với giáp thép hoặc công trình, tạo thành đám mây hơi ăn mòn.',
    why: 'Rất hiệu quả với xe tăng nặng, nhưng băng chuyền, nòng pháo và công trình lân cận cũng bị ăn mòn.',
    fix: 'Theo dõi lớp phủ Ô nhiễm và tránh đặt cụm băng chuyền mỏng manh trong vùng diệt địch bằng axit.'
  },
  chem_cryo_fire: {
    title: 'Sốc nhiệt vỡ mảnh',
    what: 'Cryo gặp Lửa làm vỡ vụn mục tiêu gần đó bằng mảnh gốm nổ lan.',
    why: 'Chu kỳ đông-nóng đột ngột làm nứt giòn vật liệu và bắn mảnh động học sang ô kế cận.',
    fix: 'Combo cực tốt để chặn giáp — chỉ cần giữ làn đường trung lập tránh xa bán kính nổ.'
  },
  chem_ice_heavy: {
    title: 'Trượt mất độ bám trên băng',
    what: 'Một đơn vị nặng trượt lệch khỏi đường trên băng và có nguy cơ đâm vào công trình bên cạnh.',
    why: 'Mặt băng giảm mạnh độ bám. Đơn vị nặng sẽ văng ngang trừ khi địch trang bị Xích gai đi băng.',
    fix: 'Để khoảng đệm hoặc đặt rào chắn dọc đường đóng băng để xe tăng trượt không tông hỏng băng chuyền.'
  },
  chem_smoke_laser: {
    title: 'Tán xạ tia Laser',
    what: 'Khói hoặc hơi nước làm tán xạ tia laser, giảm DPS nhưng lại tốn thêm điện vô ích.',
    why: 'Bụi khói dày làm suy giảm bước sóng quang học tới 65% và đẩy dòng tiêu thụ diode tăng vọt.',
    fix: 'Chuyển tháp laser khỏi làn đầy khói hoặc kết hợp với vũ khí động học/sóng âm.'
  },
  chem_gas_spark: {
    title: 'Nổ nhiên liệu - không khí!',
    what: 'Khí dễ cháy gặp tia lửa đã phát nổ — khoét một hố nổ vĩnh viễn và đầy mảnh vỡ.',
    why: 'Hơi dễ cháy bùng nổ dữ dội khi gặp lửa hoặc tia điện, biến đổi vĩnh viễn địa hình và đường đi.',
    fix: 'Xem lớp phủ Dòng chảy để kiểm tra đường địch đổi hướng và tránh trộn tia lửa/đạn cháy với đám khí.'
  },
  chem_rain_acid: {
    title: 'Thấm dòng chảy axit',
    what: 'Nước mưa cuốn axit trên bề mặt chảy xuống dốc và thấm vào nước ngầm tầng Z-1.',
    why: 'Thời tiết ẩm ướt kéo chất ô nhiễm hòa tan theo độ dốc địa hình và ngấm sâu xuống lòng đất.',
    fix: 'Kiểm tra tầng Z-1 và lớp phủ Độ ẩm; đặt Bơm thoát nước dưới dốc và giữ hiệu lực Miễn trừ chất thải.'
  },
  chem_sonic_cracked: {
    title: 'Sụp đổ kết cấu do sóng âm',
    what: 'Sóng âm cộng hưởng đã làm sập móng yếu hoặc nhịp cầu trên cao Z+1.',
    why: 'Xung âm cường độ cao làm vỡ gỗ, bê tông tươi và bê tông đã nứt (độ giòn âm học cao).',
    fix: 'Dùng móng Giảm chấn hoặc Titanium cạnh Loa sóng âm và thường xuyên kiểm tra tải trọng ở Z+1.'
  },
  chem_corpse_heat: {
    title: 'Bùng phát chướng khí',
    what: 'Xác địch phân hủy bùng thành đám mây chướng khí độc dưới nhiệt độ cao, làm tụt tinh thần.',
    why: 'Xác chưa dọn thối rữa rất nhanh khi trời nóng và giải phóng nguy hại sinh học.',
    fix: 'Cho Nhân viên vệ sinh dọn ô hoặc đốt bằng Lò thiêu để chặn phạt tinh thần và EPA.'
  },
  weather_solar_flare: {
    title: 'Nhiễu loạn bão từ Mặt Trời',
    what: 'Nhiễu địa từ đánh vào trạm phát không dây, đẩy ping và tỷ lệ rớt gói toàn công trường tăng vọt.',
    why: 'Bão từ Mặt Trời gây suy giảm cực nặng đường truyền không dây (+72% phạt) nhưng tăng nhẹ điện mặt trời.',
    fix: 'Mở lớp phủ Mạng để xem tháp nào bị lag và kéo Cáp quang dữ liệu để miễn nhiễm bão từ.'
  },
  weather_acid_rain: {
    title: 'Đợt bão mưa axit',
    what: 'Nước mưa ăn mòn đang phủ lên các ô lộ thiên, giảm tầm nhìn và thấm xuống nước ngầm Z-1.',
    why: 'Mưa axit đẩy nhanh tốc độ tích axit trên bản đồ và phản ứng mạnh với kết cấu thép.',
    fix: 'Xem lớp phủ Độ ẩm & Ô nhiễm, kiểm tra Miễn trừ chất thải trong Legal và theo dõi tầng ngầm Z-1.'
  },
  weather_blizzard: {
    title: 'Điều kiện bão tuyết khắc nghiệt',
    what: 'Gió lạnh (-12°C, gió x2.1) làm giảm điện mặt trời, đóng băng đường và đe dọa cánh tua-bin gió.',
    why: 'Bão tuyết đóng băng các ô ướt thành mặt băng trơn và đẩy tua-bin gần ngưỡng gãy 7.2 m/s.',
    fix: 'Theo dõi tốc độ gió ở Z+2, mở khóa Phanh gió khí động nếu dùng tua-bin và chuẩn bị giảm độ chính xác quang học.'
  }
};

export const VI_TIER_BRIEFING_BULLETS = {
  0: {
    bullets: [
      'Băng chuyền tự động đưa quặng → lò luyện → máy dập đạn → Tháp pháo #1.',
      'Vỏ đạn đồng tích tụ trên ô đặt pháo và làm chậm dần tốc độ xoay nòng.',
      'Dùng lớp phủ Dòng chảy và Rác để theo dõi hướng địch và mật độ vỏ đạn.'
    ],
    jumps: [
      { label: 'XÂY DỰNG' },
      { label: 'VỎ ĐẠN/RÁC' }
    ]
  },
  1: {
    bullets: [
      'Bê tông tươi mất 45s để ninh kết — đặt tháp nặng sớm có thể làm sập móng.',
      'Nòng pháo quá nhiệt (240°C bị chảy) và hao mòn theo từng phát bắn.',
      'Tầng ngầm Z-1 và ống làm mát đã mở; điều động miễn phí 1 Vệ sinh/Cơ khí.'
    ],
    jumps: [
      { label: 'HR / NHIỆT' },
      { label: 'Z-1 TẢI' }
    ]
  },
  2: {
    bullets: [
      'Lệch 3 pha > 20% (trên 15 kW) sẽ nhảy cầu dao phân khu; hãy cân bằng ΦA/ΦB/ΦC!',
      'Điện áp tụt dưới 0.78V khiến CPU hiện đại khởi động lại BIOS cứng 10s.',
      'Gió giật > 7.2 m/s làm gãy cánh tua-bin không phanh; thời tiết & drone Z+2 đã hoạt động.'
    ],
    jumps: [
      { label: 'GRID/NUC' },
      { label: 'Z+2 KHÔNG' }
    ]
  },
  3: {
    bullets: [
      'Đạn sai cỡ gây kẹt hoặc nổ nòng — hãy chỉnh công thức máy dập khớp với nòng.',
      'Chỉnh tần số hài khiên Hz trong khoảng ±300 Hz so với địch có khiên (hoặc bắn EMP).',
      'Đủ 10 phản ứng hóa học, cầu Z+1, chế độ X-Ray và địch thích nghi đã kích hoạt.'
    ],
    jumps: [
      { label: 'PARTS' },
      { label: 'KHIÊN HZ' }
    ]
  },
  4: {
    bullets: [
      'Nhân sự kiệt sức (caffeine < 25% hoặc mệt > 78%) dễ đổ cà phê và nạp nhầm đạn.',
      'Nợ lương hoặc tinh thần thấp đẩy Công đoàn Local #404 đình công tắt tháp pháo.',
      'Tiếng ồn > 88 dB và bắn trúng xe trung lập sẽ bị EPA phạt & kiện tụng.'
    ],
    jumps: [
      { label: 'LEGAL/EPA' },
      { label: 'HR/UNION' }
    ]
  },
  5: {
    bullets: [
      'Lò hạt nhân quá nhiệt ở 950°C (đếm ngược 10s) và tan chảy ở 1200°C.',
      'Gián điệp cải trang phá hoại băng chuyền, cầu dao, làm mát và cà phê — quét ở Intel!',
      'Tiếng ồn lớn đánh thức đơn vị đào hầm Z-1; Sàn Market & Vay ngân hàng đã mở.'
    ],
    jumps: [
      { label: 'LÒ PHẢN ỨNG' },
      { label: 'MARKET' }
    ]
  },
  6: {
    bullets: [
      'Bão từ Mặt Trời làm nhiễu trạm phát không dây (+72% phạt) — kéo Cáp quang để miễn nhiễm.',
      'Mưa axit làm ô nhiễm Z0 và thấm xuống nước ngầm Z-1.',
      'Cây công nghệ 24 nút kèm phí bản quyền định kỳ và đánh đổi thực tế.'
    ],
    jumps: [
      { label: 'CÔNG NGHỆ' },
      { label: 'Ô NHIỄM' }
    ]
  }
};

export const VI_TAB_MANUAL_INTRO = {
  build: 'Đặt móng, hạ tầng, băng chuyền, ống, cáp và bản thiết kế quy hoạch trên các tầng Z.',
  assembly: 'Cấu hình tháp pháo mô-đun 6 phần (Khung, Nòng, Quang học, Làm mát, CPU, Ổn áp) và sửa kẹt/chảy.',
  logistics: 'Quản lý công thức Máy dập đạn (12 loại), drone giao hàng Z+2 và dọn vỏ đạn/rò rỉ/xác.',
  grid: 'Cân bằng điện 3 pha (ΦA/ΦB/ΦC), đóng lại cầu dao, theo dõi ắc quy/băng thông và điều khiển lò phản ứng.',
  hr: 'Tuyển 6 vai trò nhân sự, giữ đầy Espresso, kiểm soát lỗi mệt/thiếu caffeine và thương lượng đình công.',
  legal: 'Đóng dấu 5 giấy phép, giữ ồn dưới trần 88 dB, vượt thanh tra EPA/OSHA và dàn xếp lệnh đình chỉ.',
  market: 'Giao dịch 7 mặt hàng biến động kèm thời gian vận chuyển và vay/trả nợ ngân hàng lãi kép.',
  tech: 'Mở khóa 24 nút công nghệ trên 5 nhánh — mọi nâng cấp đều có tác dụng phụ và phí bản quyền.',
  intel: 'Kiểm tra thông số ô đất, trang bị thích nghi của địch, phản ứng hóa học và chạy quét Phản gián.',
  overrides: 'Buồng lái tàu ngầm thủ công: chỉnh tần số hài khiên Hz (±300 Hz), dải cao AA, radar, pháo và SCRAM.'
};
