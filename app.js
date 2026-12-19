
async function uploadTeacherDocument(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');

  const title = form.querySelector('[name="title"]')?.value.trim();
  const description = form.querySelector('[name="description"]')?.value.trim() || "";
  const subject = form.querySelector('[name="subject"]')?.value.trim();
  const grade = form.querySelector('[name="grade"]')?.value.trim();
  const file = form.querySelector('input[type="file"]')?.files?.[0];

  if (!title || !subject || !grade || !file) {
    alert("Vui lòng nhập đầy đủ thông tin và chọn tài liệu.");
    return;
  }

  if (file.size > 20 * 1024 * 1024) {
    alert("File không được vượt quá 20 MB.");
    return;
  }

  const allowed = /\.(pdf|doc|docx|ppt|pptx|xls|xlsx|jpg|jpeg|png)$/i;
  if (!allowed.test(file.name)) {
    alert("Định dạng file không được hỗ trợ.");
    return;
  }

  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    alert("Bạn cần đăng nhập trước khi tải tài liệu.");
    return;
  }

  const user = authData.user;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath =
    `${user.id}/${Date.now()}-${safeName}`;

  if (button) {
    button.disabled = true;
    button.textContent = "Đang tải lên...";
  }

  try {
    // Bước 1: Tải file lên Storage
    const { error: storageError } = await supabase.storage
      .from("teacher-documents")
      .upload(storagePath, file, {
        cacheControl: "3600",
        upsert: false
      });

    if (storageError) throw storageError;

    // Bước 2: Lấy URL công khai
    const { data: urlData } = supabase.storage
      .from("teacher-documents")
      .getPublicUrl(storagePath);

    // Bước 3: Lưu thông tin vào database
    const { data: document, error: dbError } = await supabase
      .from("documents")
      .insert({
        title,
        description,
        subject,
        grade,
        file_url: urlData.publicUrl,
        storage_path: storagePath,
        file_name: file.name,
        user_id: user.id,
        status: "published"
      })
      .select()
      .single();

    if (dbError) {
      // Xóa file vừa tải nếu không lưu được thông tin
      await supabase.storage
        .from("teacher-documents")
        .remove([storagePath]);

      throw dbError;
    }

    alert("Đăng tài liệu thành công!");
    form.reset();

    // Tải lại danh sách tài liệu nếu website có hàm này
    if (typeof loadDocuments === "function") {
      await loadDocuments();
    } else {
      window.location.reload();
    }

    return document;

  } catch (error) {
    console.error("UPLOAD DOCUMENT ERROR:", error);
    alert("Không thể đăng tài liệu: " + error.message);
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Tải lên";
    }
  }
}
