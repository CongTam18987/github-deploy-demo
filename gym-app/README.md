# Sổ Tập

App tập gym và boxing tiếng Việt, chạy trên trình duyệt và cài được vào màn hình chính điện thoại (PWA). Chạy offline, không cần tài khoản, dữ liệu nằm trên máy người dùng và xuất được miễn phí.

## Chạy

Cần Node 22 trở lên.

```bash
npm install
npm run dev      # chạy thử khi sửa code
npm run build    # kiểm tra dữ liệu, kiểm tra kiểu, tạo thư mục dist/
npm run preview  # mở bản build tại http://localhost:4173
```

`dist/` là trang tĩnh, đặt ở đường dẫn con nào cũng chạy. Cần HTTPS (hoặc localhost) để cài app và dùng offline.

## Đưa lên GitHub Pages

Pages của repo này lấy thẳng từ nhánh `main`. `npm run pages` tạo bản build vào thư mục `so-tap/` ở gốc repo; commit và đẩy lên `main` là trang cập nhật tại `https://congtam18987.github.io/github-deploy-demo/so-tap/`. Không sửa tay trong `so-tap/`.

## Kiểm tra

```bash
npm run check:data  # đủ 340 bài, 20 combo boxing, không trùng, không thiếu trường, mọi id tồn tại, mọi bài có hình chuyển động
npm test            # công thức: 1RM, khối lượng, tăng tạ, bánh tạ, nhập/xuất CSV...
npm run e2e         # trình duyệt thật, khổ 375px; cần build trước, cần Playwright và Chromium
```

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `src/data/exercises/*.json` | 340 bài tập, mỗi nhóm một tệp; `boxing.json` có 42 kỹ thuật |
| `src/data/equipment.json`, `programs.json` | 46 mục dụng cụ (45 loại và "Không dụng cụ"), 9 giáo án |
| `src/data/combos.json` | 20 combo boxing, ghi bằng ký hiệu đòn |
| `scripts/poses.mjs` | Nguồn của hình chuyển động. Sửa ở đây rồi chạy `npm run poses` để tạo lại `poses.json` và `box-moves.json` |
| `src/components/PoseFigure.tsx` | Vẽ và chuyển động hình minh họa bằng SVG |
| `src/lib/logic.ts` | Mọi công thức, không phụ thuộc giao diện |
| `src/lib/boxing.ts` | Đồng hồ hiệp, gọi combo, thống kê boxing |
| `src/lib/db.ts`, `backup.ts` | IndexedDB, sao lưu, nhập và xuất |
| `src/pages/` | Các màn hình |
| `src/assets/visuals/` | Ảnh bìa. Thay bằng ảnh cùng tên là xong |

## Nguồn

- Nội dung bài tập viết lại bằng tiếng Việt, có tham khảo phần chữ của [free-exercise-db](https://github.com/yuhonas/free-exercise-db). Không dùng ảnh của bộ này.
- Hình động tác và bản đồ cơ tự vẽ bằng SVG.
- Ảnh bìa tạo bằng Meta AI. Một số ảnh có nhãn hiệu thật (Rogue, Under Armour), nên thay trước khi phát hành công khai.

Quyết định thiết kế, giới hạn và việc còn lại: xem [PROGRESS.md](PROGRESS.md).
