1. Cây đè lên nhau

- Có hiện tượng các resource đè lên nhau, resource ở phía sau đè lên resource ở phía trước
- Hình ảnh bug:

![1796289736596](image/nhat_task/1796289736596.png)

![1796289742227](image/nhat_task/1796289742227.png)

- Có thể khắc phục bằng cách đặt các resource theo thứ tự từ trái sang phải, từ trên xuống dưới

2. Chưa có hiệu ứng sóng nước

- Hiện tại chưa có hiệu ứng sóng nước ở viền của terrain tiếp giáp với nước. Ảnh như sau:

![1796289849080](image/nhat_task/1796289849080.png)

* Khi có sóng nước thì kết quả như sau ở trong public\assets\examples\Map.gif

3. Một số resource chỉ là trang trí

* Một số resource hiện tại vẫn là trang trí ?
* Ví dụ có một số sheep hay tree khi click vào không hiện tab information và pawn cũng không tới farm được.
* Yêu cầu toàn bộ resource phải là entity Resource không được chỉ là ảnh trang trí.

4. Chướng ngại vật tìm đường

- Resource cây cối không tính là chướng ngại vật chỉ có resource Gold thôi

5. Fish Unit

- Các fish unit như BombFish, HarpooShark, PaddleShark đều không thể đi trên nước.

6. Cải thiện UI

- Một số UI vẫn chưa khớp với bản gốc
- Ví dụ UI hiện tại:

![1796292626769](image/nhat_task/1796292626769.png)

- Theo minh họa gốc:

![1796292743609](image/nhat_task/1796292743609.png)

- Theo minh họa gốc thì ở chân các mỏm đá không có khe hở mà liền mạch
- Tương tự với bậc thang cũng vậy:

![1796292826406](image/nhat_task/1796292826406.png)

![1796292843859](image/nhat_task/1796292843859.png)

- Ở minh họa gốc thì bậc thang cũng liền mạch

8. Tương phản

- Sử dụng các màu cỏ khác nhau để tạo độ tương phản cho đep hơn.
- Ví dụ như sau:

![1796292578603](image/nhat_task/1796292578603.png)

9. Resource Altitude

- Hiện tại khi đặt resource tại một vị trí (x, y) chưa thiết lập tham số độ cao (altitudeLevel) đúng với độ cao tại vị trí đó, toàn bộ vẫn là 0.
- Yêu cầu đặt resource tại vị trí nào thì thiết lập độ cao tương ứng cho resource ở đó.
