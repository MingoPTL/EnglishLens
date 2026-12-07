# EnglishLens: Vercel + Docker trên máy cá nhân

## Chuẩn bị và chạy backend

Cần Docker Desktop chạy Linux containers bằng WSL 2, Node.js và tài khoản Vercel. Thư mục `models` chứa RAM, DINO, BERT và Argos. Docker đọc model từ máy cá nhân. Bản đang chạy dùng CPU vì Windows chưa thấy RTX 3050. Chế độ GPU yêu cầu Windows và Docker đều nhận NVIDIA.

Tại `E:\EnglishLens`:

```powershell
.\.venv-ram\Scripts\python.exe deploy/prepare.py
docker compose -f compose.yaml -f compose.cpu.yaml up -d --build --wait
.\.venv-ram\Scripts\python.exe -X utf8 deploy/verify.py http://127.0.0.1:7861 --local --device cpu
docker compose logs tunnel
```

Lấy URL `https://....trycloudflare.com` trong log. Đây là tunnel tạm cho khảo sát thử; URL có thể đổi khi tunnel khởi động lại. Khi khảo sát nhiều ngày nên chuyển sang named tunnel với tên miền cố định.

## Deploy giao diện

Sau lần cấu hình tài khoản và secret đầu tiên, mở Docker Desktop rồi chạy `powershell -ExecutionPolicy Bypass -File .\start-survey.ps1` tại thư mục gốc. Script chạy backend bằng CPU, nạp model, kiểm tra nhận diện, lấy URL tunnel và cập nhật Vercel. Link khảo sát vẫn là https://englishlens-survey.vercel.app. Thêm `-UseGpu` khi RTX hiện lại và Docker truy cập được GPU.

```powershell
cd deploy/site
npx --yes vercel@latest login
npx --yes vercel@latest link --yes --project englishlens-survey
npx --yes vercel@latest env add BACKEND_URL --environment production
npx --yes vercel@latest env add ENGLISHLENS_API_TOKEN --environment production --sensitive
npx --yes vercel@latest deploy --prod
```

Nhập URL tunnel cho BACKEND_URL, giá trị khóa trong file `.env` tại thư mục gốc cho ENGLISHLENS_API_TOKEN. Chỉ nhập khóa vào biến môi trường máy chủ Vercel, không chèn vào JavaScript giao diện. Không commit `.env`.

Nếu URL tunnel đổi, cập nhật BACKEND_URL trên Vercel rồi deploy lại. Chỉ upload thư mục `deploy/site`, không upload cả project. `prepare.py` có thể chạy lại để cập nhật giao diện, không đổi khóa đã có.

## Kiểm tra trước khi gửi khảo sát

1. Backend local: `http://127.0.0.1:7861/healthz` trả về ok.
2. Truy cập tunnel trực tiếp `/api/status` phải bị 401; API DroidCam không được mở công khai.
3. Qua URL Vercel, `/api/status` phải trả 200. Thử ảnh mẫu cả nhập nhãn và tự tìm nhãn. Nạp model trước giờ khảo sát vì lần đầu có thể vượt thời gian chờ 55 giây.
4. Dùng điện thoại mạng 4G/5G mở URL Vercel, cấp quyền camera, chụp ảnh và kiểm tra bounding box. Kiểm tra người không đăng nhập Vercel có mở được bản production.
5. Thử hai người đồng thời: một người có thể nhận thông báo AI đang bận (409), thử lại sau. Chưa có hàng đợi nhiều người.

Ảnh được gửi về máy chủ cá nhân để suy luận; app hiện không lưu ảnh đầu vào ra đĩa. Bộ từ và lịch sử học lưu trong trình duyệt từng người. Bản này chưa có biểu mẫu thu kết quả khảo sát tập trung.

Máy chủ phải bật, có Internet và không ngủ khi khảo sát. Vercel vẫn hiển thị giao diện khi máy tắt nhưng AI không hoạt động. Docker không tự làm model nhẹ hơn. Nếu Python local cũng đang nạp model, dừng tiến trình local trước khi chạy AI trong Docker để tránh thiếu VRAM.

## Dừng và xem lỗi

```powershell
docker compose logs --tail 100 backend
docker compose down
```

Docker build tải thư viện CUDA lớn và cần dung lượng đĩa đáng kể. Không xóa model để sửa lỗi build. Nếu GPU không nhận, kiểm tra Docker WSL 2 và driver NVIDIA trước.
