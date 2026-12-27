INSERT INTO category (id, name, en_name, icon_key, intro, sort_order, status) VALUES
(1, '蛋糕与奶油', 'CAKES & CREAM', 'cake', '绵密奶油与当季鲜果，为每一个值得庆祝的日子。', 1, 1),
(2, '挞派与酥点', 'TARTS & PASTRIES', 'croissant', '刚出炉的黄油香气，是街角最诚实的招呼。', 2, 1),
(3, '慕斯与奶冻', 'MOUSSE & PUDDING', 'mousse', '一勺冰凉与轻盈，把午后调成慢速。', 3, 1),
(4, '曲奇与礼盒', 'COOKIES & GIFTS', 'cookie', '装进罐子里的心意，适合带走，也适合分享。', 4, 1),
(5, '咖啡与茶饮', 'COFFEE & TEA', 'cup', '一杯恰到好处的温度，陪甜点多坐一会儿。', 5, 1);
ALTER TABLE category ALTER COLUMN id RESTART WITH 100;

INSERT INTO dessert (id, category_id, name, english_name, subtitle, description, price, original_price, image, tags, allergens, storage, shelf_life, stock, sales, featured, status, sort_order, rating_sum, rating_count, created_at) VALUES
(101, 1, '黑莓花园奶油蛋糕', 'Blackberry Garden Cake', '黑莓 · 香草戚风 · 轻奶油', '把一整座初夏花园搬上蛋糕。绵软的香草戚风夹着自制黑莓果酱，外层是轻盈的动物奶油与新鲜黑莓。6 寸大小，刚好适合两到四个人分食。', 168.00, 188.00, '/images/blackberry-cake.jpg', '主理人推荐,6寸约2-4人', '小麦、鸡蛋、乳制品', '冷藏 0–4℃，收到后请尽快享用', '冷藏 2 天', 8, 86, 1, 1, 1, 450, 92, DATEADD('DAY', -90, CURRENT_TIMESTAMP)),
(102, 1, '树莓开心果奶油蛋糕', 'Raspberry Pistachio Cake', '树莓 · 开心果 · 戚风', '酸甜树莓与烘烤开心果在舌尖相遇，奶油里藏着细细的坚果香。低糖配方，是下午三点最温柔的奖励。', 42.00, 46.00, '/images/raspberry-cake.jpg', '人气 TOP1,低糖可选', '小麦、鸡蛋、乳制品、坚果', '冷藏 0–4℃，建议 2 小时内享用', '冷藏 1 天', 32, 318, 1, 1, 2, 529, 108, DATEADD('DAY', -80, CURRENT_TIMESTAMP)),
(103, 1, '蓝莓轻芝士', 'Blueberry Cloud Cheesecake', '蓝莓 · 轻芝士 · 饼干底', '比起浓郁的重芝士，这一块更像一朵云。轻乳酪入口即化，顶上铺满慢熬蓝莓酱，甜度克制，尾调清爽。', 32.00, 36.00, '/images/blueberry-cheese.jpg', '清爽不腻,下午茶推荐', '小麦、鸡蛋、乳制品', '冷藏 0–4℃', '冷藏 2 天', 28, 205, 0, 1, 3, 439, 92, DATEADD('DAY', -72, CURRENT_TIMESTAMP)),
(201, 2, '法式莓果格子挞', 'Berry Lattice Tart', '当季莓果 · 黄油酥皮', '手工编格的黄油酥皮，包裹慢熬杂莓馅。边缘烤得金黄酥脆，咬开是热乎乎的酸甜果香，建议到店现烤现吃。', 26.00, 29.00, '/images/berry-tart.jpg', '现烤酥皮,酸甜莓果', '小麦、乳制品、鸡蛋', '常温 2 小时，冷藏保存', '冷藏 2 天', 24, 176, 1, 1, 4, 442, 94, DATEADD('DAY', -66, CURRENT_TIMESTAMP)),
(202, 2, '海盐焦糖可颂', 'Sea Salt Caramel Croissant', '发酵黄油 · 海盐焦糖', '27 层酥皮裹入自制海盐焦糖酱，表面撒几粒法国海盐。甜与咸在最后一口恰到好处地收尾，请记得趁热吃。', 22.00, NULL, '/images/caramel-croissant.jpg', '每日现烤,酥到掉渣', '小麦、乳制品、鸡蛋', '常温阴凉处，避免阳光直射', '常温 1 天', 36, 264, 1, 1, 5, 423, 92, DATEADD('DAY', -60, CURRENT_TIMESTAMP)),
(203, 2, '黄油原味可颂', 'Classic Butter Croissant', '法国发酵黄油 · 27 层酥皮', '只用面粉、黄油、牛奶和时间。低温长时间发酵，烤出漂亮的蜂窝切面。搭配一杯拿铁，就是法式早晨的全部理由。', 16.00, NULL, '/images/butter-croissant.jpg', '经典原味,搭配咖啡', '小麦、乳制品、鸡蛋', '常温阴凉处，避免阳光直射', '常温 1 天', 42, 198, 0, 1, 6, 348, 74, DATEADD('DAY', -55, CURRENT_TIMESTAMP)),
(301, 3, '白桃莓果奶冻杯', 'Peach & Berry Panna Cotta', '白桃 · 草莓 · 北海道淡奶油', '北海道淡奶油做成的摇晃奶冻，配上清甜白桃与新鲜草莓。每一杯都是当日现装，冰凉顺滑，拍照也很好看。', 28.00, 30.00, '/images/peach-panna.jpg', '轻盈奶冻,拍照好看', '乳制品', '冷藏 0–4℃', '冷藏 2 天', 22, 287, 1, 1, 7, 471, 96, DATEADD('DAY', -48, CURRENT_TIMESTAMP)),
(302, 3, '香橙伯爵慕斯', 'Orange Earl Grey Mousse', '香橙镜面 · 伯爵茶慕斯', '伯爵茶融入丝滑慕斯，外层是一圈明亮的香橙镜面。茶香、柑橘香与奶香层层展开，是橱窗里最先被认出的那一个。', 36.00, NULL, '/images/orange-mousse.jpg', '清橙果香,颜值担当', '小麦、鸡蛋、乳制品', '冷藏 0–4℃', '冷藏 2 天', 18, 158, 1, 1, 8, 408, 86, DATEADD('DAY', -40, CURRENT_TIMESTAMP)),
(303, 3, '经典提拉米苏', 'Classic Tiramisu', '马斯卡彭 · 浓缩咖啡 · 可可', '手指饼干吸饱浓缩咖啡，与马斯卡彭奶酪交替叠放，最后筛上法芙娜可可粉。配方含少量朗姆酒，孕妇及儿童请谨慎选择。', 34.00, NULL, '/images/tiramisu.jpg', '含微量酒精,经典必点', '小麦、鸡蛋、乳制品、大豆', '冷藏 0–4℃', '冷藏 2 天', 20, 142, 0, 1, 9, 365, 77, DATEADD('DAY', -34, CURRENT_TIMESTAMP)),
(401, 4, '海盐黑巧软曲奇', 'Sea Salt Dark Chocolate Cookie', '70% 黑巧 · 法国海盐 · 流心', '70% 黑巧克力大块入面团，边缘微脆、中心柔软，趁热掰开会有巧克力流心。一点海盐让可可的醇厚更有层次。', 14.00, NULL, '/images/choc-cookie.jpg', '流心巧克力,现烤更香', '小麦、乳制品、鸡蛋、大豆', '常温密封保存', '常温 5 天', 48, 352, 1, 1, 10, 490, 100, DATEADD('DAY', -28, CURRENT_TIMESTAMP)),
(402, 4, '海盐黄油曲奇罐', 'Butter Cookie Tin', '海盐 · 黄油 · 入口即化', '一罐约 12 枚，入口是浓郁发酵黄油香，随后浮起一丝海盐咸味。铁罐包装，送给朋友或放在办公室都刚刚好。', 46.00, NULL, '/images/cookie-tin.jpg', '伴手礼,约 12 枚', '小麦、乳制品、鸡蛋', '常温密封，避免受潮', '常温 15 天', 20, 94, 0, 1, 11, 262, 55, DATEADD('DAY', -22, CURRENT_TIMESTAMP)),
(403, 4, '春日马卡龙礼盒', 'Macaron Gift Box', '6 枚装 · 每日随机口味', '杏仁小圆饼外壳轻脆，内馅随季节变换：玫瑰荔枝、海盐焦糖、抹茶白巧……每日随机搭配 6 枚，把拆礼盒的惊喜留给你。', 58.00, 66.00, '/images/macaron-box.jpg', '送礼首选,6 枚礼盒', '杏仁、鸡蛋、乳制品', '冷藏 0–4℃，食用前回温 10 分钟', '冷藏 3 天', 15, 123, 1, 1, 12, 398, 83, DATEADD('DAY', -15, CURRENT_TIMESTAMP)),
(501, 5, '桂花燕麦拿铁', 'Osmanthus Oat Latte', '桂花蜜 · 燕麦奶 · 双份浓缩', '双份中深烘浓缩与燕麦奶融合，最后淋上一点自制桂花蜜。谷物香与花香很合拍，可选热饮或常温。', 28.00, NULL, '/images/osmanthus-latte.jpg', '秋日限定,可做热饮', '燕麦（含麸质）', '现制饮品，建议 30 分钟内饮用', '当日饮用', 50, 246, 1, 1, 13, 367, 78, DATEADD('DAY', -10, CURRENT_TIMESTAMP)),
(502, 5, '青柠薄荷气泡饮', 'Lime & Mint Fizz', '青柠 · 薄荷 · 苏打', '新鲜青柠汁、手捣薄荷叶与冰镇苏打水，没有额外糖浆。气泡细密，清爽解腻，是奶油蛋糕的好搭档。', 24.00, NULL, '/images/lime-soda.jpg', '清爽解腻,低糖', '无常见过敏原', '现制饮品，建议 30 分钟内饮用', '当日饮用', 50, 218, 0, 1, 14, 359, 80, DATEADD('DAY', -8, CURRENT_TIMESTAMP)),
(503, 5, '桂花乌龙热茶', 'Osmanthus Oolong Tea', '桂花 · 高山乌龙 · 一壶两杯', '高山乌龙焙出清甜回甘，撒入干桂花提香。一壶配两只小杯，适合两个人慢慢喝完整个下午。', 26.00, NULL, '/images/oolong-tea.jpg', '热饮,回甘清甜', '无常见过敏原', '现泡茶饮，建议趁热饮用', '当日饮用', 45, 116, 0, 1, 15, 309, 67, DATEADD('DAY', -6, CURRENT_TIMESTAMP));

ALTER TABLE dessert ALTER COLUMN id RESTART WITH 1000;
