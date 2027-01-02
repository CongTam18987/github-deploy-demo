# Boxing trong Sổ Tập: thiết kế

Đã được chủ app duyệt ngày 02/01/2027.

**Mục đích (mình hiểu):** tự học và tự tập boxing bên cạnh tập gym, cùng trải nghiệm với bài tập gym: hình chuyển động, các bước, lỗi hay gặp, giáo án, lịch sử.

**Cách làm đã cân nhắc**
- *Trong Sổ Tập (đã chọn):* chung lịch sử và giáo án, xen được gym với boxing. Đổi lại app nhiều mục hơn.
- *App riêng:* gọn hơn nhưng tách dữ liệu, phải bảo trì hai app.

**Có gì**
- Khoảng 40 kỹ thuật, 5 nhóm: thế đứng và di chuyển, đòn tay, phòng thủ, phản đòn, bài tập.
- Thuận phải hoặc trái: hình lật gương, chữ trái/phải đổi theo.
- Khoảng 20 combo ghi bằng số, xem được từng đòn nối nhau.
- Đồng hồ hiệp: mặc định 3 phút đấm, 1 phút nghỉ; chuông, báo 10 giây cuối, gọi combo trên màn hình hoặc bằng giọng nói.
- 3 giáo án: người mới 8 tuần, ở nhà không dụng cụ, gym kết hợp boxing.
- Lịch sử ghi số hiệp và số phút, không tính vào khối lượng tạ, số hiệp nhóm cơ hay kỷ lục.

**Không làm:** bài đấu đối kháng tự tập; không đổi cấu trúc dữ liệu cũ.

**An toàn:** nhắc quấn tay, giữ thẳng cổ tay.

**Lựa chọn của người làm**
- `ExType` mới `boxing`, để các công thức tạ bỏ qua và bài cardio không bị thay bằng đòn đấm.
- Đồng hồ luôn gắn với một buổi tập đang mở, hiệp nào xong ghi ngay hiệp đó.
- Phòng gym có sẵn không tự có bao cát; thiếu bao cát thì thay bằng đấm gió.
- Tên slip gọi theo bên tay trước/tay sau, vì "trong/ngoài" đổi nghĩa khi hai người khác thế.
