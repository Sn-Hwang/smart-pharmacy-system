# Smart Pharmacy

Smart Pharmacy kết nối khách hàng với nhà thuốc. Khách có thể tìm nhà thuốc quanh vị trí hiện tại hoặc một địa chỉ, xem bản đồ, chỉ đường và nhắn tin. Hệ thống có giao diện riêng cho khách hàng, chủ nhà thuốc và quản trị viên.

## Dữ liệu và tài khoản

Cả ba giao diện sử dụng API Node.js và MySQL. Không có tài khoản mặc định. Khách hàng đăng ký trong **Hồ sơ**, chủ nhà thuốc đăng ký tại `/pharmacy/`. Từ thư mục `backend`, chạy `npm run create-admin` để tạo quản trị viên đầu tiên rồi thiết lập MFA tại `/admin/`.

Mở ứng dụng từ máy chủ Node. Nếu lưu trữ giao diện riêng, đặt `apiBaseUrl` trong `docs/runtime-config.js` thành origin HTTPS của backend và thêm origin giao diện vào `CORS_ORIGINS`. Nếu dùng reverse proxy cùng tên miền, chuyển tiếp cả /api/health và các đường dẫn /api/ tới Node. Khi chưa đặt apiBaseUrl, ứng dụng kiểm tra trạng thái ready trước khi gửi thông tin đăng nhập. GitHub Pages cần cấu hình API HTTPS riêng. Dữ liệu cục bộ cũ không được nhập tự động.

Khi triển khai, dùng cơ sở dữ liệu riêng, HTTPS, khóa bí mật riêng, sao lưu định kỳ và kiểm tra cấu hình production trong [hướng dẫn Auth](backend/auth/README.md). Không dùng cơ sở dữ liệu kiểm thử cho người dùng thật.

## Chạy với backend

Cần **Node.js 22** (từ 22.16), **npm 10** (từ 10.9.2) và **Docker Compose** để chạy MySQL 8.4. Từ thư mục gốc của repo, chạy từng lệnh sau. Chỉ chạy `npm run init:local` khi chưa có `backend/.env`.

```bash
cd backend
npm ci
npm run init:local
docker compose up -d --wait mysql
npm run migrate
npm start
```

Mở [ứng dụng](http://localhost:3000/) và [kiểm tra API](http://localhost:3000/api/health). Xem [hướng dẫn Auth](backend/auth/README.md) để cấu hình quản trị và xác thực.

- **Tài khoản và hồ sơ.** Trên trang khách, mở **Hồ sơ → Đăng nhập / Đăng ký**. Bản chạy qua Node lưu hồ sơ vào MySQL. Các tài khoản và dữ liệu demo cũ trên trình duyệt không tự chuyển sang máy chủ. Dùng tài khoản thử nghiệm và dữ liệu giả khi phát triển.
- **Nhà thuốc.** Đăng ký tại `/pharmacy/`, gửi hồ sơ và chờ quản trị viên duyệt tại `/admin/`. Dùng các phiên trình duyệt riêng cho từng vai trò. Sau khi được duyệt, bấm **Tải lại** để quản lý kho, nhận tin nhắn và lập đơn.
- **Bản đồ.** Thu phóng bằng con lăn, hai ngón tay hoặc nút +/−. Tìm theo vị trí, tọa độ, tên thành phố, tên nhà thuốc hoặc địa chỉ. Kết quả kết hợp nhà thuốc đã duyệt với danh mục OpenStreetMap có ghi ngày cập nhật. Thư viện Leaflet được phục vụ cùng ứng dụng. Nền bản đồ trực tuyến cần `tile.openstreetmap.org`, tra địa chỉ ngoài danh mục cần `nominatim.openstreetmap.org`, chỉ đường cần `router.project-osrm.org`. Trình duyệt cần gửi nguồn trang khi tải ô bản đồ.
- **Tin nhắn.** Khách có thể gửi văn bản và ảnh tối đa 2 MB cho nhà thuốc đã liên kết và được duyệt. Sau khi khách gửi tin, chủ nhà thuốc đó có thể xem tiền sử bệnh và dị ứng của khách trong hội thoại.
- **Đặt hàng.** Khách có thể tự đặt hàng từ kho ở **Hồ sơ → Đơn & hóa đơn**. Nhà thuốc cũng có thể lập đơn theo email khách. Khách xác nhận trước khi chủ nhà thuốc phát hành hóa đơn. Hóa đơn được lưu dưới dạng đơn đã phát hành với giá và thuế tại thời điểm lập. Đây là bản ghi nội bộ, không thay thế hóa đơn thuế.
- **Phản ánh.** Khách và chủ nhà thuốc gửi phản hồi cho quản trị viên. Quản trị viên xem, đánh dấu đã xử lý hoặc mở lại trên trang quản trị.
- **Kiểm thử trình duyệt.** Trên cơ sở dữ liệu thử nghiệm đã chạy migration, khởi động ứng dụng rồi chạy `python3 tests/browser_workflow.py` từ `backend` với Playwright và Chromium. Bộ này tạo tài khoản, nhà thuốc, đơn và phản hồi thử nghiệm. Khi dùng tên miền xem trước, thêm chính xác nguồn HTTPS của trang vào `CORS_ORIGINS` cùng các nguồn cục bộ trước khi khởi động.
- **Đối chiếu Đơn thuốc Quốc gia.** Nhà thuốc đã được duyệt nhập mã đơn, tải ảnh hoặc nhập danh sách thuốc, rồi bấm **So sánh đơn thuốc**. Web hiển thị thuốc khớp tên và hàm lượng, khác hàm lượng, thiếu thông tin hoặc chỉ có ở một bên. Tra cứu thật cần `NATIONAL_PRESCRIPTION_APP_NAME` và `NATIONAL_PRESCRIPTION_APP_KEY` do đơn vị vận hành cấp. Cấu hình hai giá trị trên máy chủ, theo [tài liệu 808, mục VIII từ trang 20](https://donthuocquocgia.vn/quyet-dinh-808.pdf). Xem tên biến trong [backend/.env.example](backend/.env.example).
- **Kiểm thử.** Trong `backend`, chạy `npm test` cho bộ kiểm thử Node.js. Bộ tích hợp MySQL dùng `npm run test:integration` sau khi chạy migration.

## Chia sẻ web dùng MySQL qua Cloudflare Quick Tunnel

Dùng dữ liệu kiểm thử và mật khẩu riêng vì bất kỳ ai có link đều có thể mở web. Máy chạy web cần Node.js 22.16+, npm 10, Docker Desktop đang chạy và cloudflared. Dừng bản web đang dùng cổng 3000 trước khi chạy.

Trên Windows, cài bằng `winget install --id Cloudflare.cloudflared`, mở lại PowerShell ở thư mục gốc repo và chạy `.\start-tunnel.cmd`. Lệnh này dùng MySQL của Docker Compose trong backend, tạo .env nếu thiếu và chạy migration. Nếu dùng MySQL riêng đã cấu hình và đã migrate, chỉ chạy `npm run tunnel` trong backend.

Các bước tương đương trên Linux/macOS sau khi cài cloudflared và Docker Compose:

```bash
cd backend
npm ci
test -f .env || npm run init:local
docker compose up -d --wait mysql
npm run migrate
npm run tunnel
```

Gửi link HTTPS in sau dòng **Link công khai**. Trang khách hàng ở `/`, nhà thuốc ở `/pharmacy/`, admin ở `/admin/`. Mở `/api/health` trên cùng link để kiểm tra trạng thái `ready`. Web và API dùng chung địa chỉ, chỉ cổng HTTP được chuyển tiếp. Không công khai cổng MySQL hay gửi file .env.

Giữ máy và terminal hoạt động. Ctrl+C dừng web và tunnel, MySQL vẫn chạy. Link thay đổi sau mỗi lần mở. Nếu không kết nối được, kiểm tra HTTPS đến api.trycloudflare.com và kết nối ra ngoài cổng 7844 (TCP hoặc UDP).
