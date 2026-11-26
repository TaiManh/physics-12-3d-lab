# PhysicsLab 3D — Hệ Thống 15 Phòng Thí Nghiệm Ảo Vật Lý 3D (THPT)

Bộ mô phỏng Vật lý 3D tương tác thời gian thực kết hợp đồ thị HUD 2D, âm thanh thực tế (Web Audio API) và bảng giải công thức trực quan bám sát chương trình Vật lý THPT (GDPT 2018). Tương thích hoàn toàn với **Máy tính, Điện thoại (iOS/Android) và Máy tính bảng** (hỗ trợ cài đặt PWA).

## Danh mục 15 Thí nghiệm 3D

### 1. `waves/` — Sóng Cơ, Giao Thoa & Sóng Điện Từ (`WaveLab 3D`)
- Giao thoa sóng mặt chất lỏng 3D (Shader phản xạ, đường Hyperbol, mặt cắt biên độ 3D).
- Giao thoa sóng âm 3D (Đám mây hạt dao động dọc, mặt cắt áp suất & Micro Web Audio).
- Giao thoa ánh sáng Y-âng 3D (Đơn sắc, Hỗn hợp vân trùng & Ánh sáng trắng cầu vồng).
- Sóng dừng trên sợi dây & Âm thoa Melde (2 đầu cố định / 1 đầu tự do, tách sóng tới & phản xạ).
- Sóng điện từ 3D ($\vec{E} \perp \vec{B} \perp \vec{v}$, phân cực tròn/elip & kính phân cực Malus).

### 2. `magnetism/` — Chương 3: Từ Trường & Cảm Ứng Điện Từ (`MagnetLab 3D`)
- Từ phổ & Đường sức từ 3D (Dây thẳng, khung tròn, ống dây Solenoid, nam châm thẳng & chữ U).
- Lực từ $F = BIL\sin\theta$ (Cân từ) & Quỹ đạo hạt mang điện (Lực Lorentz tròn / xoắn ốc 3D).
- Cảm ứng điện từ Faraday & Định luật Lenz (Kéo thả thanh nam châm 3D qua cuộn dây nối điện kế $G$).
- Máy phát điện xoay chiều 3D & Quan hệ vuông pha $\Phi(t) - e(t)$.
- Máy biến áp 3D & Thực nghiệm đối chiếu nguồn AC / DC.

### 3. `nuclear/` — Chương 4: Vật Lý Hạt Nhân (`NuclearLab 3D`)
- Thí nghiệm tán xạ hạt $\alpha$ của Rutherford (Đối chiếu mô hình Thomson & màn $\text{ZnS}$).
- Xây dựng hạt nhân $^A_Z X$, Cân độ hụt khối $\Delta m$ 3D & Đồ thị năng lượng liên kết riêng $E_{\text{lkr}}(A)$.
- Định luật phóng xạ $N(t) = N_0 \cdot 2^{-t/T}$, Ống đếm Geiger-Müller & Độ lệch tia $\alpha, \beta^-, \beta^+, \gamma$.
- Phản ứng phân hạch $^{235}\text{U}$ & Điều khiển hệ số nhân neutron $k$ trong lò phản ứng.
- Phản ứng nhiệt hạch D–T trong buồng từ trường Tokamak & Rào thế Coulomb $U(r)$.

## Chạy thử cục bộ & Điện thoại cùng Wi-Fi
Chạy file `start-all-labs.bat` trên Windows và mở địa chỉ `http://localhost:8126` (hoặc địa chỉ IP Wi-Fi hiển thị trên cửa sổ dòng lệnh để mở trực tiếp trên điện thoại).

## Triển khai miễn phí lên GitHub Pages
Dự án là **100% Static Web** (đã kèm sẵn `.nojekyll` và `manifest.json`), chỉ cần đẩy lên một kho chứa GitHub và bật **Settings → Pages → Deploy from a branch (`main` / `/root`)** là có ngay đường dẫn `https://<username>.github.io/<repo-name>/` truy cập mọi nơi trên điện thoại và máy tính.
