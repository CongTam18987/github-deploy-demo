# Tiến độ

Ưu tiên 1 (mục 1–11) và ưu tiên 2 (mục 12–17) đã xong. Ưu tiên 3 (thẻ chia sẻ, ảnh tiến độ, Apple Health, Health Connect, đồng hồ) chưa làm, chờ yêu cầu.

## Quyết định đã tự chọn

- **Một buổi tập mở tại một thời điểm.** Mỗi thay đổi ghi ngay vào IndexedDB.
- **Cân nặng lưu bằng kg**, chỉ đổi khi hiển thị. Ở lb, mức tăng là 5 lb thân trên và 10 lb thân dưới.
- **Hình minh họa:** yêu cầu ban đầu là 50 bài có hình 2 tư thế, sau đổi thành mọi bài có chuyển động. Cả 298 bài có 2–4 tư thế nối mượt. Máy bật "giảm chuyển động" thì hình đứng yên, có nút chạy. Bài tự tạo dùng bản đồ cơ.
- **Khối lượng:** hai quả tạ hoặc tập từng bên được nhân đôi. Khởi động không tính vào khối lượng, kỷ lục, số hiệp tuần.
- **1RM (Epley)** chỉ tính từ hiệp 1–12 lần.
- **Số hiệp nhóm cơ:** cơ chính 1, cơ phụ 0,5. Mức vừa là 10–20 hiệp/tuần với nhóm lớn, 6–14 với nhóm nhỏ.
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

## Giới hạn

- Âm báo hết giờ nghỉ có thể không kêu khi khóa màn hình hoặc chuyển app, do trình duyệt tạm dừng trang. App giữ sáng màn hình khi tập để hạn chế việc này.
- iPhone: Safari không hỗ trợ rung.
- Chưa thử trên điện thoại thật, mới thử bằng Chromium giả lập 375px.
- Nhập Strong và Hevy mới thử với tệp mẫu tự viết theo định dạng của hai app, chưa thử với tệp xuất thật.
- Cân nặng thanh EZ (10 kg), thanh trap (25 kg), máy Smith (0 kg) là giả định.
- Hình minh họa là sơ đồ đơn giản. Nội dung kỹ thuật chưa được HLV hay chuyên gia y tế duyệt.
- Bản build cho GitHub Pages nằm ở `so-tap/`, chỉ lên mạng khi có trên nhánh `main`.
