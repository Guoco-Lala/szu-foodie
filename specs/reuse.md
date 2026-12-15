# 原项目参考与贡献边界

## 本次界面与素材来源

- 用户提供 M01 页面截图作为集成上下文，M02 正式入口复用本仓库 M01 的请求层、抽签、评价、榜单和审核组件，基线为 `b8348e2`，作者 Guoco-Lala。分支集成后的 F1–F4 在正式入口重新执行。
- 用户指定的博客作为留白、标题层级和页面节奏参考。M02 实现 Vue 页面及响应式样式。[界面参考](https://xn--ygr25xpohxwz.com/blog/)
- `public/images/food.jpg` 来自 Unsplash，只用于首页大图。来源照片标识为 `photo-1546069901-ba9599a7e63c`。[图片来源](https://images.unsplash.com/photo-1546069901-ba9599a7e63c)
- `public/images/demo/101.jpg` 至 `108.jpg` 用于原始示例菜品各自配图。照片取自 Wikimedia Commons，作者与许可见下表；均已居中裁剪并缩放为 800×800 JPEG（质量 82）并去除 EXIF。CC BY / CC BY-SA 素材保留署名与许可声明，其衍生图片继续按相同许可分享。这些是演示用菜品照片，不代表真实售卖的菜单，校园实拍素材仍可后续替换。

| 本地文件 | 菜品 | 来源文件（Wikimedia Commons） | 作者 | 许可 |
| --- | --- | --- | --- | --- |
| `demo/101.jpg` | 番茄鸡蛋面 | [Tomato scrambled eggs noodles.jpg](https://commons.wikimedia.org/wiki/File:Tomato_scrambled_eggs_noodles.jpg) | Fumikas Sagisavas | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `demo/102.jpg` | 香菇滑鸡饭 | [HK Kwun Tong Lunch Box dim sum mushroom chicken rice Nov 2018 01.jpg](https://commons.wikimedia.org/wiki/File:HK_Kwun_Tong_Lunch_Box_dim_sum_mushroom_chicken_rice_Nov_2018_01.jpg) | Manfilliomia | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `demo/103.jpg` | 牛肉卷 | [Beef roll (26894574996).jpg](https://commons.wikimedia.org/wiki/File:Beef_roll_(26894574996).jpg) | T.Tseng | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| `demo/104.jpg` | 鱼片粥 | [Fish congee in home.jpg](https://commons.wikimedia.org/wiki/File:Fish_congee_in_home.jpg) | Apeach316 | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) |
| `demo/105.jpg` | 砂锅豆腐 | [Barbecued pork, oysters, tofu, and mushrooms in a clay pot - San Francisco, CA (27433).jpg](https://commons.wikimedia.org/wiki/File:Barbecued_pork,_oysters,_tofu,_and_mushrooms_in_a_clay_pot_-_San_Francisco,_CA_(27433).jpg) | Daderot | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `demo/106.jpg` | 香辣拌面 | [Bibim-guksu.jpg](https://commons.wikimedia.org/wiki/File:Bibim-guksu.jpg) | JeongHO Suh (daecheonnet) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `demo/107.jpg` | 黑椒饭 | [Pork Rack Rice in Black Pepper Sauce.jpg](https://commons.wikimedia.org/wiki/File:Pork_Rack_Rice_in_Black_Pepper_Sauce.jpg) | Ceeseven | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `demo/108.jpg` | 蒸蛋饭 | [SZ 深圳 Shenzhen 龍崗 Longgang 禾坪崗村 Hepinggang Cun shop 江小長沙碗仔餸飯店 Jiangxiao Changsha Steamed Rice Restaurant October 2023 R12S 13 egg minced pork.jpg](https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3_Shenzhen_%E9%BE%8D%E5%B4%97_Longgang_%E7%A6%BE%E5%9D%AA%E5%B4%97%E6%9D%91_Hepinggang_Cun_shop_%E6%B1%9F%E5%B0%8F%E9%95%B7%E6%B2%99%E7%A2%97%E4%BB%94%E9%A4%B8%E9%A3%AF%E9%A3%9F%E5%BA%97_Jiangxiao_Changsha_Steamed_Rice_Restaurant_October_2023_R12S_13_egg_minced_pork.jpg) | Fenguang Chisingh 3800 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
- 字体 DM Sans、Noto Sans SC 经 Google Fonts CSS 引用，网络不可用时使用系统 sans-serif。[字体服务](https://fonts.google.com/)

## 前期选题参考

软件工程课的[八人协作项目](https://github.com/Frident114514/exp_5/tree/345a760f58b72f374229e7a56a4047dc1726f3dc)提供选题背景和文档组织参考。深大食光独立建库，初始提交仅含本课程规划、协作配置和模板。

| 参考来源 | 本项目处理方式 |
| --- | --- |
| 原项目 README、成员任务与验收矩阵 | 沿用成员编号、分阶段交接、验收留证的组织方式，重写两人任务 |
| [M04 校园榜单契约](https://github.com/Frident114514/exp_5/blob/345a760f58b72f374229e7a56a4047dc1726f3dc/specs/contracts/m04-campus-rankings.md) | 参考单用户改分、五人门槛和审核状态。按菜品均分排行，菜品照片直接关联投稿 |
| 原学生小程序和管理员页面 | 独立规划一套响应式 Web 界面，加入预算、餐次、收藏与抽签 |

如后续采用原代码、图片或其他组员材料，先核对可复用范围及课程要求，再按下表登记。历史验收数据仅作背景，本课程在对应提交上重新验证。

| 本项目路径 | 来源仓库与提交、原作者 | 使用范围与依据 | 本次修改人及工作 | 新验收证据 |
| --- | --- | --- | --- | --- |
| 待发生时填写 | | | | | |
