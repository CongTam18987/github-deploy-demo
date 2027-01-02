# Tiến độ

Ưu tiên 1 (mục 1–11) và ưu tiên 2 (mục 12–17) đã xong. Ưu tiên 3 (thẻ chia sẻ, ảnh tiến độ, Apple Health, Health Connect, đồng hồ) chưa làm, chờ yêu cầu.

## Quyết định đã tự chọn

- **Một buổi tập mở tại một thời điểm.** Mỗi thay đổi ghi ngay vào IndexedDB.
- **Cân nặng lưu bằng kg**, chỉ đổi khi hiển thị. Ở lb, tạ đòn tăng 5 lb, tạ đơn 2 lb nếu phòng có mức đó.
- **Hình minh họa:** yêu cầu ban đầu là 50 bài có hình 2 tư thế, sau đổi thành mọi bài có chuyển động. Cả 298 bài gym có 2–4 tư thế nối mượt. Máy bật "giảm chuyển động" thì hình đứng yên, có nút chạy. Bài tự tạo dùng bản đồ cơ.
- **Khối lượng:** hai quả tạ hoặc tập từng bên được nhân đôi. Khởi động không tính vào khối lượng, kỷ lục, số hiệp tuần.
- **1RM (Epley)** chỉ tính từ hiệp 1–12 lần.
- **Số hiệp nhóm cơ:** cơ chính 1, cơ phụ 0,5. Khoảng nên tập thay theo mục tiêu, xem `WEEKLY` trong `src/lib/logic.ts`.
- **Hồi phục:** 24–96 giờ tùy số hiệp và RPE, chỉ là ước tính và sửa tay được.
- **Giảm tải:** gợi ý sau 4–6 tuần tùy trình độ hoặc 2 buổi giảm liên tiếp ở một bài; bớt khoảng 40% số hiệp và 10% tạ.
- **Mức tạ lần đầu** là điểm khởi đầu thấp, app ghi rõ cần tự chỉnh.
- **Thay bài** giữ các hiệp đã xong của bài cũ.
- **Khôi phục JSON thay toàn bộ** dữ liệu hiện có, trong một giao dịch. Nhập CSV thì cộng thêm và bỏ qua buổi trùng.

## Sửa theo báo cáo UAT 01/01/2027
Đã sửa cả 18 mục, `e2e/uat.mjs` kiểm lại từng mục. Các lựa chọn đi kèm:
- Thêm giáo án "Tạ đơn 3 buổi" cho người có tạ đơn nhưng không có tạ đòn hay máy.
- Bài thiếu dụng cụ được đổi sẵn ngay ở Hôm nay, ghi "Thay cho…", không gạch ngang nữa.
- Số lần và giờ nghỉ của giáo án có sẵn đi theo mục tiêu. Ngoại lệ: "Người mới 8 tuần" giữ số riêng, người mới chọn mục tiêu sức mạnh vẫn dùng mức tăng cơ. Bài người dùng đã tự sửa thì giữ nguyên.
- Bài đơn khớp không hiện nhãn kiểu chuyển động, vì "Đẩy" hay "Kéo" dễ gây hiểu sai.
- Danh sách và Bản đồ cơ dùng chung bộ lọc trong URL (`cochinh`).

## Nâng cấp theo cẩm nang và UAT lần hai, 01/01/2027
`e2e/nang-cap.mjs` kiểm từng mục. Dữ liệu cũ và tệp JSON cũ dùng tiếp được: chỉ thêm trường cài đặt có giá trị mặc định, không đổi cấu trúc bảng nên không cần tăng số phiên bản.
- **Chọn bài theo phòng:** giáo án, bài thay thế và bài dễ hơn dùng chung hàm `substitutes`; chấm theo cơ chính, kiểu chuyển động, độ khó, trình độ.
- **Gợi ý mức tạ (`suggestNext`):** hai buổi liền đạt số lần cao nhất ở mọi hiệp mới tăng, tạ đòn 2,5 kg, tạ đơn 1 kg, máy một nấc. Hai buổi liền dưới mức thấp thì giảm 5–10% hoặc giữ. Chỉ tăng tới mức tạ phòng gym có.
- **Đổi phòng ở Hôm nay:** thêm được nơi tập mới ngay tại đó. Buổi đang tập dở giữ nguyên bài.
- **Chia sẻ:** ảnh 1080 × 1350 vẽ trên máy, không có tên, cân nặng, số đo. Link giáo án nén trong phần sau dấu #, không gửi lên máy chủ; nội dung link được kiểm từng trường trước khi nhập.
- **Góc nhìn thứ hai** cho 34 bài, khai báo trong `scripts/poses.mjs` với hậu tố `~2`.
- **Nhắc sao lưu:** từ 5 buổi mới và quá 14 ngày chưa xuất; để sau 7 ngày hoặc tắt hẳn.
- **Thông báo hết giờ nghỉ** mặc định tắt, chỉ hiện khi app ở nền.
- **Ảnh:** đã xóa logo thương hiệu trên bánh tạ, giày, quần, bình nước trong ba ảnh; giữ dấu Meta AI.
- **Chưa làm:** đồng bộ đám mây (cần tài khoản và khóa OAuth của chủ app), đồng hồ và Apple Health/Health Connect (cần app gốc), cờ `goiPro` (yêu cầu ban đầu là không thu phí lịch sử và xuất dữ liệu, cần chủ app quyết định).

## Boxing, 02/01/2027
42 kỹ thuật, 20 combo, đồng hồ hiệp, 3 giáo án. `src/lib/boxing.test.ts` và `e2e/boxing.mjs` kiểm lại. Dữ liệu cũ dùng tiếp được.
- **Loại bài riêng (`boxing`):** không tính vào khối lượng tạ, số hiệp nhóm cơ, hồi phục, kỷ lục. Hiệp và phút boxing đếm riêng ở Tiến độ.
- **Nội dung viết theo tay trước, tay sau.** `{lead}` và `{rear}` trong dữ liệu đổi thành trái hoặc phải theo thế đứng; hình vẽ cho người thuận phải rồi lật gương.
- **Đồng hồ** tính từ thời điểm bắt đầu nên treo máy vẫn đúng pha. Hiệp nào xong ghi ngay hiệp đó, kết thúc sớm ghi số giây thật, dưới 10 giây thì không ghi.
- **Đọc combo** chỉ chạy khi máy có giọng tiếng Việt, không thì hiện chữ.
- **Dụng cụ:** phòng gym có sẵn không tự có bao cát; thiếu thì thay bằng đấm gió. Có thêm mẫu "Nơi tập boxing".
- **Chưa kiểm:** nội dung kỹ thuật chưa được huấn luyện viên duyệt; chuông và giọng đọc chưa nghe thử trên điện thoại thật.

## Giới hạn

- Âm báo hết giờ nghỉ có thể không kêu khi khóa màn hình hoặc chuyển app, do trình duyệt tạm dừng trang. App giữ sáng màn hình khi tập để hạn chế việc này.
- iPhone: Safari không hỗ trợ rung.
- Chưa thử trên điện thoại thật, mới thử bằng Chromium giả lập 375px.
- Nhập Strong và Hevy mới thử với tệp mẫu tự viết theo định dạng của hai app, chưa thử với tệp xuất thật.
- Cân nặng thanh EZ (10 kg), thanh trap (25 kg), máy Smith (0 kg) là giả định.
- Hình minh họa là sơ đồ đơn giản. Nội dung kỹ thuật chưa được HLV hay chuyên gia y tế duyệt.
- Bản build cho GitHub Pages nằm ở `so-tap/`, chỉ lên mạng khi có trên nhánh `main`.
