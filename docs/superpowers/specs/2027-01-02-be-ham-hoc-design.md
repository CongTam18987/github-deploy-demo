# Bé Ham Học: thiết kế (đã duyệt 2027-01-02)

**Mục đích:** bé Việt Nam 3-5 tuổi chưa biết đọc tự mở app, chọn game và hoàn thành một bài không cần người lớn.

**Nguyên tắc:** giọng nói + bàn tay hoạt hình thay cho chữ; nút ≥ 64pt; một nhiệm vụ mỗi màn; không thua, không đếm giờ; offline; không thu thập dữ liệu.

**Không làm:** quảng cáo, SDK bên thứ ba, tài khoản, mượn hình ảnh/bố cục app khác.

## Hướng làm
- **Chọn:** TypeScript thuần + SVG cho game, Canvas chỉ cho confetti. Nhẹ, nét ở mọi cỡ màn hình.
- Không chọn Phaser (nặng, phải đổi SVG thành texture) hay React (không lợi cho tương tác kéo liên tục).

## Đã chốt
- Tên: Bé Ham Học. Nhân vật: Nghé, trâu con xanh tím đội lá sen, 4 trạng thái (chào, chỉ tay, vui, động viên ôm trái tim), vẽ lại bằng SVG theo bảng nhân vật của chủ dự án.
- Chữ in hoa trước; 33 hình chữ dùng chung cho tiếng Việt và tiếng Anh. Tiếng Việt đọc theo âm.
- StoreKit 2 trực tiếp. Dự kiến miễn phí trọn Thẻ từ và Tô màu; hỏi lại cùng giá ở giai đoạn 3.
- Chủ dự án có Mac và tài khoản Apple Developer. Bản thử: build vào `be-ham-hoc/` trên `main`.

## Giai đoạn
1. Trang chủ + Tô chữ A, B, C, rồi dừng để thử trên iPhone.
2. Năm game còn lại, mỗi lần một game; bổ sung đủ chữ cái.
3. Sticker, góc phụ huynh, mua gói.
4. Capacitor, icon, ảnh chụp, checklist App Store.

## Lựa chọn của người làm (giai đoạn 1)
- Một bài = tô cùng chữ 3 lượt, mỗi lượt một sao, để bài đủ dài dù chữ chỉ có 1 nét.
- Game chưa làm vẫn hiện ở trang chủ dạng "đang ngủ"; chạm vào thì Nghé dẫn về game chơi được.
- Hình từ ví dụ được lưu làm sticker ngay từ bây giờ; màn bộ sưu tập làm ở giai đoạn 3.
