/** Why an order was not carried out, in the words shown to the player. */
export const REFUSALS: Record<string, string> = {
    NOT_HOST: "Chỉ chủ phòng làm được việc này", UNKNOWN_MAP: "Server không có bản đồ này",
    CAPACITY: "Hết sức chứa", GOLD: "Thiếu vàng", WOOD: "Thiếu gỗ", MEAT: "Thiếu thịt",
    PLACE: "Không đặt được ở đây", FAR: "Phải xây gần một công trình của bạn", SHORE: "Phải xây gần một công trình của bạn hoặc sát bờ nước", ENEMY_NEAR: "Quá gần nhà đối thủ",
    CANT_TRAIN: "Nhà này không huấn luyện được lính đó", CANT_BUILD: "Không xây được loại nhà này",
    QUEUE: "Hàng đợi huấn luyện đã đầy", UNBUILT: "Nhà chưa xây xong", WATER: "Nhà phải ở gần nước để đóng thuyền"
}
