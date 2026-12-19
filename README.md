# Teacher Hub

Website tĩnh dùng Supabase JS v2 qua CDN, có thể deploy trực tiếp lên Netlify.

## Cấu hình
1. Mở `config.js`.
2. Thay `YOUR_SUPABASE_PROJECT_URL` bằng Project URL trong Supabase.
3. Thay `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY` bằng Publishable key (hoặc anon key ở project cũ).
4. Chỉ dùng key public. Không đưa `service_role`/secret key vào frontend.

## Deploy GitHub + Netlify
1. Tạo repository GitHub `teacher-hub`.
2. Upload toàn bộ file trong thư mục này lên thư mục gốc repository.
3. Trên Netlify, chọn Add new site > Import an existing project > GitHub.
4. Chọn repository `teacher-hub`.
5. Build command để trống; Publish directory nhập `.`.
6. Deploy site.

## Supabase
- Cần có các bảng `profiles`, `documents`, `comments`, `favorites`, `reports` và bucket public `teacher-documents`.
- Cần cấu hình RLS/policies phù hợp. Không tắt RLS để sửa lỗi.
- Bảng `documents` dự kiến có: `id,title,description,subject,grade,file_url,storage_path,file_name,user_id,status,downloads,created_at`.
- Bảng `comments`: `id,document_id,user_id,content,created_at`.
- Bảng `favorites`: `id,document_id,user_id`.
- Bảng `reports`: `id,document_id,user_id,reason,status`.
- Bảng `profiles`: `id,full_name,avatar_url,role`.

## Tạo admin
Sau khi đăng ký tài khoản, quản trị viên dự án cần đổi role của đúng user thành `admin` trong Supabase Table Editor, bảng `profiles`. Không cho phép người dùng tự sửa role qua website. Hãy kiểm tra RLS và chỉ cấp quyền admin cho tài khoản đáng tin cậy.

## Lưu ý
Đây là bộ frontend khởi đầu. Trước khi mở rộng công khai, cần kiểm tra kỹ RLS, giới hạn tệp, chống spam, quy trình kiểm duyệt tài liệu và các chính sách báo cáo. Không coi giao diện admin là lớp bảo mật; quyền phải được kiểm soát ở Supabase.
