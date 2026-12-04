1. Nhấn xuyên UI

- Khi click vào UI thì sự kiện click bị xuyên qua cả UI

![1796291140388](image/bao_task/1796291140388.png)

- Như ảnh ở trên đây khi click vào "Huấn Luyện" thì UI biến mất vào chuyển thành chọn "Cây" ở phía sau UI.

![1796291200387](image/bao_task/1796291200387.png)

- Fix lại sự kiện click không được xuyên qua UI

2. Thông báo sinh quân

- Hiện tại vị trí thông báo không hợp lý cho lắm gây lệch nút sinh quân lên trên.

![1796291827608](image/bao_task/1796291827608.png)

- Chuyển thông báo ra ví trí khác cho hợp lý hơn.

3. Tên bị lỗi phông

- Tên tiếng việt của một số Entity bị lỗi phông
- Ví dụ như sau:

![1796292196279](image/bao_task/1796292196279.png)

- Nếu không fix được thì dùng tên tiếng anh cũng được

4. Một số Unit chưa có Icon/Avatar

- Một số unit chưa có avatar ở phần sinh quân

![1796292251716](image/bao_task/1796292251716.png)

- Như cung thủ ở đây có avatar còn Gnoll chưa có:

![1796292276572](image/bao_task/1796292276572.png)

- Toàn bộ các unit đều có avatar một số unti khác soldier thì avatar ở trong public\assets\enemy\enemy avatars
- Nếu thực sự không có thì dùng frame đầu của idle làm avatar.

5. Tab chọn building

- Chưa có tab để chọn buidling để xây
- Tab này không cần xử lý logic khi player chọn building và click vào vị trí trên bản đồ chỉ cần có UI tab đó là được.

6. State

- Chưa có phần hiển thị game state ví dụ số lượng resource, capacity, ...

7. Nút hiển thị Unit

- Thêm một nút "Show Unit" để hiển điều chỉnh Unit có depth lớn để hiển thị đè lên các Entity khác.
- Không cần implement logic của nút này chỉ cần UI.

8. Selected Entity

- Làm phần UI để biết là đang select entity nào.
- Có thể làm một vòng dưới chân, mũi tên chỉ vào, ô vuông, .... tùy chọn hợp lý là được.

9. Faction

- Làm phần UI để phân biệt Unit, building giữa các faction với nhau.
- Không được dùng màu của Entity để làm thứ phân biệt phải dùng cái khác. Ví dụ Pawn có 5 màu thì không được dùng 5 màu đso để phân biệt vì hiện tại 1 faction có thể sinh ra Unit có cả 5 màu.

10. Xây Building

- Thêm một hàm để xây building
- Yêu cầu phải kiểm tra xung quanh xem có đủ điều kiện để xây building không.
- Chưa cần tích hợp hàm này vào logic game luôn để tích hợp sau.
