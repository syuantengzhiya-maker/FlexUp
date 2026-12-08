/* FlexUp i18n: English / Bahasa Melayu / 中文 — natural phrasing, full UI coverage */
(() => {
'use strict';
if (window.FlexI18n) return;
const KEY = 'flexup.lang';
const LANGS = { en: 'English', ms: 'Bahasa Melayu', zh: '中文' };
const SPEECH = { en: 'en-US', ms: 'ms-MY', zh: 'zh-CN' };
const VOICE_RE = { en: /^en/i, ms: /^(ms|id)/i, zh: /^zh/i };
const SEP = ' ¦ ';
const RAW = `
of ¦ daripada ¦ /
Off ¦ Mati ¦ 关
pts ¦ mata ¦ 分
Best ¦ Terbaik ¦ 最佳
Date ¦ Tarikh ¦ 日期
Done ¦ Siap ¦ 完成
Goal ¦ Sasaran ¦ 目标
Good ¦ Baik ¦ 有效
HOLD ¦ TAHAN ¦ 保持
Home ¦ Laman utama ¦ 首页
Left ¦ Kiri ¦ 左
Pain ¦ Sakit ¦ 疼痛
reps ¦ ulangan ¦ 次
Save ¦ Simpan ¦ 保存
sets ¦ set ¦ 组
Tip: ¦ Petua: ¦ 小提示：
Angle ¦ Sudut ¦ 角度
Combo ¦ Kombo ¦ 连击
HOLD! ¦ TAHAN! ¦ 保持！
Hold… ¦ Tahan… ¦ 保持…
LEVEL ¦ TAHAP ¦ 等级
Level ¦ Tahap ¦ 等级
Notes ¦ Nota ¦ 备注
Print ¦ Cetak ¦ 打印
READY ¦ SEDIA ¦ 准备
Right ¦ Kanan ¦ 右
Saved ¦ Disimpan ¦ 已保存
Score ¦ Markah ¦ 得分
Squat ¦ Cangkung ¦ 深蹲
Stars ¦ Bintang ¦ 星星
Start ¦ Mula ¦ 开始
Today ¦ Hari ini ¦ 今天
⬇ CSV ¦ ⬇ CSV ¦ ⬇ 导出
500 XP ¦ 500 XP ¦ 500 XP
Change ¦ Perubahan ¦ 变化
FlexUp ¦ FlexUp ¦ FlexUp
Great! ¦ Bagus! ¦ 好！
Hello! ¦ Hai! ¦ 你好！
ML Lab ¦ Data postur ¦ 姿势数据
Saved. ¦ Disimpan. ¦ 已保存。
Smooth ¦ Lancar ¦ 流畅
STEADY ¦ STABIL ¦ 稳住
Steady ¦ Stabil ¦ 稳定
AR Game ¦ Permainan AR ¦ AR 游戏
Cat-Cow ¦ Kucing-Lembu ¦ 猫牛式
Cleared ¦ Dikosongkan ¦ 已清除
Great!  ¦ Bagus!  ¦ 好！
History ¦ Sejarah ¦ 历史
No rush ¦ Jangan kejar ¦ 不用赶
Patient ¦ Pesakit ¦ 病人
Perfect ¦ Sempurna ¦ 完美
Results ¦ Rekod ¦ 记录
Rewards ¦ Ganjaran ¦ 奖励
Session ¦ Sesi ¦ 训练
Spot on ¦ Tepat ¦ 很到位
🖨 Print ¦ 🖨 Cetak ¦ 🖨 打印
😴 Tired ¦ 😴 Penat ¦ 😴 累了
Check-in ¦ Semakan ¦ 打卡
Exercise ¦ Senaman ¦ 训练
Good rep ¦ Ulangan baik ¦ 有效一次
Nice one ¦ Bagus ¦ 不错
Progress ¦ Rekod ¦ 记录
Sessions ¦ Sesi ¦ 次数
Swelling ¦ Bengkak ¦ 肿胀
Timeline ¦ Jangka masa ¦ 时间线
too fast ¦ terlalu laju ¦ 太快
🔊 Voice: ¦ 🔊 Suara: ¦ 🔊 语音：
🥱 Boring ¦ 🥱 Bosan ¦ 🥱 有点闷
Committed ¦ Komited ¦ 很投入
Condition ¦ Keadaan ¦ 情况
Excellent ¦ Cemerlang ¦ 非常好
Exercises ¦ Senaman ¦ 训练
Form data ¦ Data postur ¦ 姿势数据
Good form ¦ Postur baik ¦ 姿势良好
Good reps ¦ Ulangan baik ¦ 有效次数
Good work ¦ Bagus ¦ 不错
Side bend ¦ Bengkok sisi ¦ 侧弯
Simulated ¦ Simulasi ¦ 模拟
Stay tall ¦ Kekal tegak ¦ 保持直立
That’s it ¦ Itu dia ¦ 对了
Therapist ¦ Fisioterapi ¦ 治疗师
This week ¦ Minggu ini ¦ 本周
Well done ¦ Syabas ¦ 真棒
Clear data ¦ Padam data ¦ 清除数据
Complete 🎉 ¦ Siap 🎉 ¦ 完成 🎉
day streak ¦ hari berturut ¦ 连续天数
Export CSV ¦ Eksport CSV ¦ 导出 CSV
First step ¦ Langkah pertama ¦ 第一步
Hold power ¦ Kuasa tahan ¦ 保持力度
Keep going ¦ Teruskan ¦ 继续
Large text ¦ Tulisan besar ¦ 大字体
My Results ¦ Rekod saya ¦ 我的记录
Squat form ¦ Postur cangkung ¦ 深蹲姿势
Well done! ¦ Syabas! ¦ 真棒！
10 sessions ¦ 10 sesi ¦ 10 次训练
25 sessions ¦ 25 sesi ¦ 25 次训练
3-day habit ¦ Tabiat 3 hari ¦ 连续 3 天
Back camera ¦ Kamera belakang ¦ 后置摄像头
Current set ¦ Set semasa ¦ 当前组
Days / week ¦ Hari / minggu ¦ 每周几天
e.g. 482913 ¦ cth. 482913 ¦ 例如 482913
Import CSV: ¦ Import CSV: ¦ 导入 CSV：
Keep going… ¦ Teruskan… ¦ 继续…
Larger text ¦ Tulisan lebih besar ¦ 更大字体
My Progress ¦ Rekod saya ¦ 我的记录
Saved code  ¦ Kod disimpan  ¦ 已保存编号 
Switch role ¦ Tukar peranan ¦ 切换角色
Voice style ¦ Gaya suara ¦ 语音风格
Your badges ¦ Lencana anda ¦ 你的徽章
3-day streak ¦ Berturut 3 hari ¦ 连续 3 天
7-day streak ¦ Berturut 7 hari ¦ 连续 7 天
Back to Home ¦ Balik laman utama ¦ 回首页
Front camera ¦ Kamera hadapan ¦ 前置摄像头
Good control ¦ Kawalan baik ¦ 控制得好
Good evening ¦ Selamat malam ¦ 晚上好
Good morning ¦ Selamat pagi ¦ 早上好
How to do it ¦ Cara buat ¦ 怎么做
Live Session ¦ Latihan langsung ¦ 实时训练
No data yet. ¦ Belum ada data. ¦ 还没有数据。
of good reps ¦ ulangan baik ¦ 次有效动作
Patient code ¦ Kod pesakit ¦ 病人编号
Patient mode ¦ Mod pesakit ¦ 病人模式
Please pause ¦ Sila berhenti sebentar ¦ 请先暂停
Prescription ¦ Preskripsi ¦ 处方
Sit-to-Stand ¦ Duduk ke berdiri ¦ 坐到站
Slow it down ¦ Perlahan sikit ¦ 慢一点
Start camera ¦ Buka kamera ¦ 打开摄像头
Stop at pain ¦ Berhenti jika sakit ¦ 疼痛就停
View rewards ¦ Lihat ganjaran ¦ 看奖励
Week warrior ¦ Juara seminggu ¦ 一周坚持
AI Pose Coach ¦ Jurulatih pose AI ¦ AI 姿态教练
Avg good reps ¦ Purata ulangan baik ¦ 平均有效次数
Body tracking ¦ Jejak badan ¦ 身体跟踪
Hold it there ¦ Tahan di situ ¦ 保持住
Next exercise ¦ Senaman seterusnya ¦ 下一个动作
Range builder ¦ Pembina jarak gerak ¦ 活动度进步
Reach the orb ¦ Capai bola cahaya ¦ 够到光球
Reach the Orb ¦ Capai bola cahaya ¦ 够到光球
Recorded rep  ¦ Ulangan dirakam  ¦ 已录 
Return slowly ¦ Balik perlahan ¦ 慢慢回来
Session saved ¦ Sesi disimpan ¦ 已保存
Test accuracy ¦ Uji ketepatan ¦ 测试准确率
Training data ¦ Data latihan ¦ 训练数据
⏱ Little time ¦ ⏱ Masa sikit ¦ ⏱ 时间不多
🏅 Your badges ¦ 🏅 Lencana anda ¦ 🏅 你的徽章
After Exercise ¦ Selepas latihan ¦ 练完之后
Avg pain after ¦ Purata sakit selepas ¦ 练后平均疼痛
Camera stopped ¦ Kamera ditutup ¦ 摄像头已关
days this week ¦ hari minggu ni ¦ 本周天数
Done recording ¦ Selesai rakam ¦ 完成录制
Finish session ¦ Tamat sesi ¦ 结束训练
Giving-up risk ¦ Risiko berhenti ¦ 放弃风险
Good afternoon ¦ Selamat petang ¦ 下午好
Hold it there… ¦ Tahan di situ… ¦ 保持住…
I am a Patient ¦ Saya pesakit ¦ 我是病人
Left side only ¦ Kiri sahaja ¦ 仅左侧
MediaPipe Pose ¦ MediaPipe Pose ¦ MediaPipe 姿态
Move into view ¦ Masuk dalam kamera ¦ 请进入画面
Restart camera ¦ Mulakan semula kamera ¦ 重启摄像头
Return slowly. ¦ Balik perlahan. ¦ 慢慢回来。
See my results ¦ Tengok rekod saya ¦ 查看我的记录
Shoulder raise ¦ Angkat bahu ¦ 肩上举
Steady posture ¦ Postur stabil ¦ 姿势稳定
Take your time ¦ Ambil masa ¦ 慢慢来
Therapist mode ¦ Mod fisioterapi ¦ 治疗师模式
Therapist View ¦ Skrin fisioterapi ¦ 治疗师页面
Voice guidance ¦ Panduan suara ¦ 语音提示
▶ How to do it ¦ ▶ Cara buat ¦ ▶ 怎么做
⚠ Please pause ¦ ⚠ Sila berhenti sebentar ¦ ⚠ 请先暂停
✅ Save session ¦ ✅ Simpan sesi ¦ ✅ 保存本次训练
👀 How to do it ¦ 👀 Cara buat ¦ 👀 怎么做
📝 Prescription ¦ 📝 Preskripsi ¦ 📝 处方
📷 Start camera ¦ 📷 Buka kamera ¦ 📷 打开摄像头
3. Safety check ¦ 3. Semakan selamat ¦ 3. 安全确认
Aim for the orb ¦ Sasarkan bola cahaya ¦ 对准光球
Both – together ¦ Kedua-dua – bersama ¦ 两侧一起
Choose Exercise ¦ Pilih senaman ¦ 选择动作
Delete all data ¦ Padam semua data ¦ 删除全部数据
General / other ¦ Umum / lain-lain ¦ 一般 / 其他
It hurts – stop ¦ Sakit – berhenti ¦ 疼就停
Move into view. ¦ Masuk dalam kamera. ¦ 请进入画面。
No records yet. ¦ Belum ada rekod. ¦ 还没有记录。
Not deep enough ¦ Belum cukup dalam ¦ 幅度不够
Pain rise limit ¦ Had naik sakit ¦ 疼痛上升上限
Patient results ¦ Rekod pesakit ¦ 病人记录
Physiotherapist ¦ Fisioterapi ¦ 治疗师
Point collector ¦ Pengumpul mata ¦ 积分达人
Right side next ¦ Sisi kanan seterusnya ¦ 接下来右侧
Right side only ¦ Kanan sahaja ¦ 仅右侧
See my progress ¦ Tengok rekod ¦ 看记录
Sit down slowly ¦ Duduk perlahan ¦ 慢慢坐下
Stand up slowly ¦ Bangun perlahan ¦ 慢慢站起
Stars & rewards ¦ Bintang & ganjaran ¦ 星星和奖励
Your recordings ¦ Rakaman anda ¦ 你的录制
😊 I feel better ¦ 😊 Saya rasa lebih baik ¦ 😊 感觉好些了
😐 No change yet ¦ 😐 Belum ada perubahan ¦ 😐 还没什么变化
Physio Companion ¦ Teman fisioterapi ¦ 复健助手
Start exercising ¦ Mula senaman ¦ 开始训练
Starting camera… ¦ Membuka kamera… ¦ 正在打开摄像头…
XP to next level ¦ XP ke tahap seterusnya ¦ 升级还需 XP
Best angle ≥ 100° ¦ Sudut terbaik ≥ 100° ¦ 最佳角度 ≥ 100°
Move into view –  ¦ Masuk dalam kamera –  ¦ 请进入画面 – 
No exercises yet. ¦ Belum ada senaman. ¦ 还没有安排动作。
Today's exercises ¦ Senaman hari ini ¦ 今天的训练
Today’s exercises ¦ Senaman hari ini ¦ 今天的训练
1. Choose exercise ¦ 1. Pilih senaman ¦ 1. 选择动作
2. Pain right now: ¦ 2. Sakit sekarang: ¦ 2. 现在有多痛：
Any order is fine. ¦ Boleh buat ikut suka. ¦ 先做哪个都可以。
Complete 1 session ¦ Siapkan 1 sesi ¦ 完成 1 次训练
Start my exercises ¦ Mula senaman saya ¦ 开始我的训练
▶ Start exercising ¦ ▶ Mula senaman ¦ ▶ 开始训练
AI Pose · on-device ¦ AI Pose · dalam peranti ¦ AI 姿态 · 本机
All done for today. ¦ Siap untuk hari ini. ¦ 今天全部完成。
Come back up slowly ¦ Balik tegak perlahan ¦ 慢慢回正
Pain after exercise ¦ Sakit selepas senaman ¦ 练后疼痛
Stars &amp; rewards ¦ Bintang & ganjaran ¦ 星星和奖励
Stroke / hemiplegia ¦ Strok / lumpuh sebelah ¦ 中风 / 偏瘫
Goal Timeline (Demo) ¦ Jangka masa matlamat (demo) ¦ 目标时间（演示）
I can’t see you well ¦ Sukar nampak anda ¦ 看不太清你
Keep your body still ¦ Badan jangan goyang ¦ 身体保持稳定
Please stop and rest ¦ Sila berhenti dan rehat ¦ 请停下来休息
Continue today's plan ¦ Teruskan rancangan hari ini ¦ 继续今天的计划
Form data (therapist) ¦ Data postur (fisioterapi) ¦ 姿势数据（治疗师）
Good reps per session ¦ Ulangan baik setiap sesi ¦ 每次有效次数
Physiotherapist setup ¦ Tetapan fisioterapi ¦ 治疗师设置
Sciatica / nerve pain ¦ Sakit saraf sciatica ¦ 坐骨神经痛
Seated knee extension ¦ Luruskan lutut (duduk) ¦ 坐姿伸膝
Voice during exercise ¦ Suara semasa senaman ¦ 训练时语音
I am a Physiotherapist ¦ Saya fisioterapi ¦ 我是治疗师
Lower your arms slowly ¦ Turunkan tangan perlahan ¦ 慢慢放下手臂
Lower your foot slowly ¦ Turunkan kaki perlahan ¦ 慢慢放下脚
Save condition & notes ¦ Simpan keadaan & nota ¦ 保存情况与备注
Bone fracture / post-op ¦ Patah tulang / lepas bedah ¦ 骨折 / 术后
I can’t see you well –  ¦ Sukar nampak anda –  ¦ 看不太清你 – 
Last 7 days (good reps) ¦ 7 hari lepas (ulangan baik) ¦ 近 7 天（有效次数）
Leaning too far forward ¦ Terlalu condong ke depan ¦ 身体前倾过多
Powered by on-device AI ¦ AI berjalan dalam peranti ¦ 端侧 AI
Return slowly – no force ¦ Balik perlahan — jangan paksa ¦ 慢慢回来——不要用力
Apply suggested exercises ¦ Guna senaman dicadangkan ¦ 使用建议动作
Rep too small – try again. ¦ Ulangan terlalu kecil – cuba lagi. ¦ 幅度太小 – 再试一次。
Seated sciatic nerve glide ¦ Glid saraf sciatic (duduk) ¦ 坐姿坐骨神经滑动
Older adult / deconditioned ¦ Warga emas / kurang aktif ¦ 长者 / 体能较弱
Move toward Cow, then neutral ¦ Ke arah Lembu, kemudian neutral ¦ 转向牛式，再回中立
Camera AI is watching your form ¦ AI kamera pantau postur anda ¦ 摄像头 AI 在看你的姿势
Live Session – Physio Companion ¦ Latihan langsung – Teman fisioterapi ¦ 实时训练 – 复健助手
Not deep enough – reach the orb. ¦ Belum cukup dalam — capai bola cahaya. ¦ 幅度不够——请够到光球。
No records yet for this exercise. ¦ Belum ada rekod untuk senaman ni. ¦ 这个动作还没有记录。
Now breathe in, and come back up. ¦ Sekarang tarik nafas, dan balik tegak. ¦ 现在吸气，回到直立。
Ready. Begin the movement slowly. ¦ Sedia. Mulakan gerakan perlahan. ¦ 准备。慢慢开始动作。
Tap Start, then pick an exercise. ¦ Tekan Mula, kemudian pilih senaman. ¦ 点开始，再选要做的动作。
Camera on – loading body tracking… ¦ Kamera hidup – memuatkan jejak badan… ¦ 摄像头已开 – 正在加载身体跟踪…
Complete a session to see results. ¦ Siapkan satu sesi untuk nampak rekod. ¦ 完成一次训练后即可查看。
Move a little more to start a rep. ¦ Gerak sikit lagi untuk mula ulangan. ¦ 再动一点才开始计数。
0 = no pain · 10 = worst imaginable ¦ 0 = tak sakit · 10 = paling teruk ¦ 0 = 不痛 · 10 = 最痛
My therapist approved this exercise ¦ Fisioterapi saya sudah setuju senaman ni ¦ 治疗师已同意这个动作
Now breathe in, and lower your arms. ¦ Sekarang tarik nafas, dan turunkan tangan. ¦ 现在吸气，放下手臂。
Now breathe in, and lower your foot. ¦ Sekarang tarik nafas, dan turunkan kaki. ¦ 现在吸气，放下脚。
Now breathe out, and stand up slowly. ¦ Sekarang hemus nafas, dan bangun perlahan. ¦ 现在呼气，慢慢站起。
Please tick every required box first. ¦ Sila tanda semua kotak dulu. ¦ 请先勾选全部必选项。
Your physiotherapist will set a plan. ¦ Fisioterapi anda akan set rancangan. ¦ 治疗师会帮你安排。
Side setting changed – counters reset. ¦ Tetapan sisi berubah – kaunter direset. ¦ 侧边设置已改 – 计数已重置。
FACE the camera, hips to hands visible. ¦ HADAP kamera, pinggul ke tangan nampak. ¦ 正面朝向镜头，髋到双手可见。
Now the RIGHT side – move into the orb. ¦ Sekarang sisi KANAN – menuju bola cahaya. ¦ 现在右侧 – 去够光球。
You are doing well. Keep a steady pace. ¦ Bagus. Teruskan rentak yang selesa. ¦ 不错，按自己舒服的节奏继续。
A short session still counts. Go gently. ¦ Senaman pendek pun ok. Buat perlahan-lahan. ¦ 练一会儿也算。慢慢来。
I am alone in view and the floor is clear ¦ Saya seorang je dalam kamera, lantai kosong ¦ 镜头里只有我，地面干净
Ready. Breathe in, and squat down slowly. ¦ Sedia. Tarik nafas, dan cangkung perlahan. ¦ 准备。吸气，慢慢下蹲。
Nice control today. Keep this steady pace. ¦ Kawalan bagus hari ni. Kekalkan rentak ni. ¦ 今天控制得不错。保持这个节奏。
🎉 All sets complete! Tap “Finish session”. ¦ 🎉 Semua set siap! Tekan “Tamat sesi”. ¦ 🎉 全部组数完成！点「结束训练」。
It has been a few days. Start gently today. ¦ Sudah beberapa hari tak latihan. Hari ini buat lembut je. ¦ 有几天没练了。今天先轻轻做。
Too fast – slow and controlled is the goal. ¦ Terlalu laju — perlahan dan terkawal lebih baik. ¦ 太快了——慢而稳才是目标。
FACE the camera, shoulders and hips visible. ¦ HADAP kamera, bahu dan pinggul nampak. ¦ 正面朝向镜头，肩和髋可见。
My physiotherapist cleared me after an alert ¦ Selepas amaran, fisioterapi sudah benarkan saya terus ¦ 出现提醒后，治疗师已允许我继续
All done for today. Rest is part of recovery. ¦ Siap untuk hari ini. Rehat juga penting. ¦ 今天做完了。休息也是恢复的一部分。
Enough reps recorded. Press “Done recording”. ¦ Cukup ulangan dirakam. Tekan “Selesai rakam”. ¦ 录制次数已够。请按「完成录制」。
Home exercises guided by your physiotherapist ¦ Senaman di rumah ikut panduan fisioterapi ¦ 在家按治疗师指导练习
I agree to use the camera (video is not saved) ¦ Saya setuju guna kamera (video tak disimpan) ¦ 同意使用摄像头（不会保存视频）
No exercise is prescribed. Ask your therapist. ¦ Tiada senaman ditetapkan. Tanya fisioterapi anda. ¦ 还没有开训练。请问治疗师。
No repetition captured yet – do one rep first. ¦ Belum ada ulangan – buat satu dulu. ¦ 还没有记下动作 – 先做一次。
Ready. Breathe out, and raise your arms slowly. ¦ Sedia. Hemus nafas, dan angkat tangan perlahan. ¦ 准备。呼气，慢慢举起手臂。
Now breathe in, and return slowly. Do not force. ¦ Sekarang tarik nafas, dan balik perlahan. Jangan paksa. ¦ 现在吸气，慢慢回来。不要硬撑。
Ready. Breathe out, and bend to the side slowly. ¦ Sedia. Hemus nafas, dan bengkok ke tepi perlahan. ¦ 准备。呼气，慢慢向侧面弯。
Stay on all fours – hands and knees on the floor ¦ Kekal empat kaki — tangan dan lutut di lantai ¦ 保持四点支撑——手和膝盖贴地
You finished this exercise. Rest if you need to. ¦ Senaman ni sudah siap. Rehat jika perlu. ¦ 这个动作做完了。需要的话就休息。
Now breathe in, and sit down slowly with control. ¦ Sekarang tarik nafas, dan duduk perlahan dengan kawalan. ¦ 现在吸气，慢慢有控制地坐下。
Stand SIDEWAYS to the camera, whole body visible. ¦ Berdiri SISI menghadap kamera, seluruh badan nampak. ¦ 侧对镜头站立，全身入镜。
Feeling tired is normal. Rest is part of recovery. ¦ Penat itu biasa. Rehat sebahagian dari pemulihan. ¦ 觉得累很正常。休息也是恢复。
When you are ready, start today's exercises below. ¦ Bila sedia, mula senaman hari ini di bawah. ¦ 准备好了就从下面开始今天的训练。
When you are ready, start today’s exercises below. ¦ Bila sedia, mula senaman hari ini di bawah. ¦ 准备好了就从下面开始今天的训练。
Large buttons · voice guidance · track your progress ¦ Butang besar · suara panduan · jejak kemajuan ¦ 大按钮 · 语音提示 · 看进度
Patient code (optional, for later phone app / cloud) ¦ Kod pesakit (pilihan, untuk app telefon / cloud kemudian) ¦ 病人编号（可选，以后手机 App / 云同步用）
Ready. Breathe out, and straighten your knee slowly. ¦ Sedia. Hemus nafas, dan luruskan lutut perlahan. ¦ 准备。呼气，慢慢伸直膝盖。
Exercises locked until your therapist checks the alert. ¦ Senaman dikunci sampai fisioterapi semak amaran. ¦ 有提醒未处理，训练暂时锁定。
Safety first. Speak to your therapist before continuing. ¦ Utamakan selamat. Tanya fisioterapi dulu sebelum terus. ¦ 安全第一。继续前先问治疗师。
Powered by on-device AI · Camera AI is watching your form ¦ AI dalam peranti · AI kamera pantau postur anda ¦ 端侧 AI · 摄像头 AI 在看你的姿势
Ready. Breathe out, lean a little forward and stand up slowly. ¦ Sedia. Hemus nafas, condong sikit ke depan dan bangun perlahan. ¦ 准备。呼气，稍向前倾，慢慢站起。
No login. Data stays on this device. You can switch role later. ¦ Tak perlu log masuk. Data kekal dalam peranti ni. Boleh tukar peranan kemudian. ¦ 不用登录。数据只存在这台设备。之后可以切换角色。
Round the mid-back more – the curve must increase from neutral. ¦ Bulatkan tengah belakang lagi — lengkung mesti bertambah dari biasa. ¦ 再圆一点中背——弯度要比放松时更明显。
Left side done! Switch to your RIGHT side, then press “Continue”. ¦ Kiri siap! Tukar ke kanan, kemudian tekan “Terus”. ¦ 左侧完成！换到右侧，再按「继续」。
Pain is too high today. Do not exercise. Contact your physiotherapist. ¦ Sakit terlalu tinggi hari ni. Jangan senaman. Hubungi fisioterapi. ¦ 今天太痛了，不要练。请联系治疗师。
This browser cannot save data. Your records will be lost between pages. ¦ Pelayar ni tak boleh simpan data. Rekod akan hilang bila tukar halaman. ¦ 此浏览器无法保存数据。翻页后记录可能丢失。
Badges unlock as you practise – linked to real sessions, not random games. ¦ Lencana buka bila anda berlatih — ikut sesi betul, bukan main random. ¦ 徽章靠真实训练解锁，不是随便玩游戏。
Could not load the body-tracking model (check internet). Camera still works. ¦ Tidak dapat muat model jejak badan (semak internet). Kamera masih berfungsi. ¦ 无法加载身体跟踪模型（请检查网络）。摄像头仍可用。
Keep exercises the therapist confirmed. Use side mode for one-sided weakness. ¦ Guna senaman yang fisioterapi sahkan. Guna mod kiri/kanan jika lemah sebelah. ¦ 使用治疗师确认过的动作。单侧无力时用左/右侧模式。
There is a safety alert. Contact your physiotherapist before exercising again. ¦ Ada amaran keselamatan. Hubungi fisioterapi sebelum senaman semula. ¦ 有安全提醒。再次训练前请先联系治疗师。
Now breathe in and move toward Cow – gentle chest lift, soft belly. Then return. ¦ Sekarang tarik nafas ke arah Lembu — dada angkat lembut, perut longgar. Kemudian balik. ¦ 现在吸气转向牛式——轻轻挺胸，腹部放松。然后回来。
Turn on the suggested exercises for this condition? You can still edit each one. ¦ Hidupkan senaman dicadangkan untuk keadaan ni? Anda masih boleh ubah satu-satu. ¦ 要打开此情况建议的动作吗？之后仍可逐项修改。
Sit SIDEWAYS to the camera, hip to ankle visible. Focus on straightening the knee. ¦ Duduk SISI ke kamera, dari pinggul ke buku lali nampak. Fokus luruskan lutut. ¦ 侧对镜头坐下，髋到踝可见。重点是伸直膝盖。
Day-to-day change can be hard to feel. Check Results to see your numbers over time. ¦ Perubahan harian susah dirasa. Tengok Rekod untuk nombor dari semasa ke semasa. ¦ 每天的变化不容易感觉到。到「记录」里看数字。
Prototype companion tool. It does not diagnose and does not replace your physiotherapist. ¦ Ini hanya alat bantu. Ia tidak diagnosis dan tidak ganti fisioterapi anda. ¦ 这是辅助工具，不能诊断，也不能代替治疗师。
Ready. On all fours. Breathe out and round into Cat – tuck the chin and lift the mid-back. ¦ Sedia. Empat kaki. Hemus nafas dan bulat jadi Kucing — dagu masuk, tengah belakang naik. ¦ 准备。四点支撑。呼气圆成猫式——收下巴，中背向上。
Breathe OUT as you stand up, breathe steadily at the top, breathe IN as you sit down slowly. ¦ HEMUS nafas bila bangun, nafas biasa di atas, TARIK nafas bila duduk perlahan. ¦ 站起时呼气，在顶点平稳呼吸，慢慢坐下时吸气。
Breathe OUT as you raise your arm, breathe steadily during the hold, breathe IN as you lower. ¦ HEMUS nafas bila angkat tangan, nafas biasa semasa tahan, TARIK nafas bila turunkan. ¦ 举手时呼气，保持时平稳呼吸，放下时吸气。
You have a pain or safety alert. Please contact your physiotherapist before exercising again. ¦ Ada amaran sakit. Jangan senaman dulu — hubungi fisioterapi anda. ¦ 有疼痛或安全提醒。先别练，联系治疗师。
Sciatic glide and gentle mobility. Stop if symptoms shoot down the leg. Prefer seated options. ¦ Glid sciatic dan gerak lembut. Berhenti jika simptom menjalar ke kaki. Lebih baik pilihan duduk. ¦ 坐骨神经滑动和轻柔活动。症状向下窜到腿就停。优先坐姿。
Breathe OUT as you straighten your knee, breathe steadily during the hold, breathe IN as you lower. ¦ HEMUS nafas bila luruskan lutut, nafas biasa semasa tahan, TARIK nafas bila turunkan. ¦ 伸膝时呼气，保持时平稳呼吸，放下时吸气。
Stay in the pain-free range set by the therapist. Partial ROM only. Avoid loading the healing site. ¦ Kekal dalam julat tanpa sakit yang fisioterapi set. ROM separa sahaja. Jangan beban kawasan yang sembuh. ¦ 保持在治疗师设定的无痛范围内。仅部分活动度。避免给愈合部位加负荷。
Breathe OUT as you bend to the side, breathe steadily during the hold, breathe IN as you come back up. ¦ HEMUS nafas bila bengkok ke tepi, nafas biasa semasa tahan, TARIK nafas bila balik tegak. ¦ 侧弯时呼气，保持时平稳呼吸，回正时吸气。
You have a safety alert. Tick the clearance box only after your physiotherapist says you may continue. ¦ Ada amaran. Tanda kotak ni hanya selepas fisioterapi benarkan anda terus. ¦ 有安全提醒。只有治疗师说可以继续时，再勾选此框。
Breathe IN as you bend down, OUT as you stand up. Keep breathing during the hold – never hold your breath. ¦ TARIK nafas bila turun, HEMUSkan bila bangun. Terus bernafas semasa tahan — jangan tahan nafas. ¦ 下蹲时吸气，站起时呼气。保持时也要呼吸——不要憋气。
On all fours, SIDEWAYS to the camera so your whole side is visible. Hands under shoulders, knees under hips. ¦ Empat kaki, SISI ke kamera supaya sisi badan nampak. Tangan bawah bahu, lutut bawah pinggul. ¦ 四点支撑，侧对镜头使侧面全身可见。手在肩下，膝在髋下。
Breathe OUT as you straighten and point the toes up, breathe IN as you return. Never force or push into symptoms. ¦ HEMUS nafas bila luruskan dan jari kaki ke atas, TARIK nafas bila balik. Jangan paksa jika ada simptom. ¦ 伸直并勾脚时呼气，回来时吸气。有症状时不要硬撑。
Fewer reps, seated or supported options first. Sit-to-Stand and gentle mobility. Large on-screen text recommended. ¦ Kurang ulangan, duduk atau dengan sokongan dulu. Duduk-ke-berdiri dan gerak lembut. Tulisan besar digalakkan. ¦ 次数少一些，先做坐姿或有支撑的。坐到站和轻柔活动。建议大字体。
Ready. Keep your back tall. Breathe out, straighten the knee and gently point the toes up. Stop if symptoms increase. ¦ Sedia. Belakang tegak. Hemus nafas, luruskan lutut dan jari kaki ke atas lembut. Berhenti jika simptom bertambah. ¦ 准备。背部挺直。呼气，伸膝并轻轻勾脚。症状加重就停。
Keep AR Game on. Reach the glowing orb, hold if asked, then return slowly. Slow and controlled scores higher than speed. ¦ Biar permainan AR hidup. Capai bola cahaya, tahan jika diminta, balik perlahan. Perlahan lebih baik dari laju. ¦ 请打开 AR。够到光球，需要时停住，再慢慢回来。稳比快更重要。
Sit on a firm chair SIDEWAYS to the camera, whole body visible. Feet flat on the floor. Use armrests only if prescribed. ¦ Duduk atas kerusi teguh, SISI ke kamera, seluruh badan nampak. Kaki rata di lantai. Guna sandaran tangan hanya jika disuruh. ¦ 坐在稳固椅子上侧对镜头，全身入镜。双脚平放。仅在医嘱下使用扶手。
Prefer Left or Right only (or sequence). Sit-to-Stand and seated knee extension are often safer early. Add support notes. ¦ Lebih baik Kiri atau Kanan sahaja (atau bergilir). Duduk-ke-berdiri dan lurus lutut duduk biasanya lebih selamat awal-awal. Tambah nota sokongan. ¦ 建议只用左侧或右侧（或左右轮流）。坐到站和坐姿伸膝早期通常更安全。可加支撑备注。
One rest day does not break your streak. Extra reps beyond the goal give limited extra XP. Never push through sharp pain – safety always comes first. ¦ Sehari rehat tak putuskan rentetan. Ulangan lebih dari sasaran bagi XP terhad. Jangan paksa jika sakit tajam — selamat dulu. ¦ 休息一天不会中断连续记录。超过目标的次数只给有限额外 XP。刺痛时不要硬撑——安全第一。
Breathe OUT as you round into Cat (tuck chin, push mid-back up). Breathe IN as you move toward Cow (lift chest, soft belly). Never force the end range. ¦ HEMUS nafas bila bulat jadi Kucing (dagu masuk, tengah belakang naik). TARIK nafas ke arah Lembu (dada angkat, perut lembut). Jangan paksa hujung gerak. ¦ 圆背成猫式时呼气（收下巴、中背向上）。向牛式时吸气（挺胸、腹部放松）。不要强求极限。
Sit SIDEWAYS, hip to ankle visible. Keep spine tall. Point toes UP (dorsiflex) while straightening the knee. Move slowly – stop immediately if sharp pain or tingling increases. ¦ Duduk SISI, pinggul ke buku lali nampak. Belakang tegak. Jari kaki ke ATAS sambil luruskan lutut. Perlahan — berhenti jika sakit tajam atau kebas bertambah. ¦ 侧坐，髋到踝可见。脊柱挺直。伸膝时脚趾向上。慢慢做——刺痛或麻加重立刻停。
`;
const MAP = { en: {}, ms: {}, zh: {} };
const missing = new Set();
for (const line of RAW.split('\n')) {
  const p = line.split(SEP);
  if (p.length < 3) continue;
  const en = p[0].trim(), ms = p[1].trim(), zh = p[2].trim();
  if (!en) continue;
  MAP.en[en] = en; MAP.ms[en] = ms; MAP.zh[en] = zh;
}
let lang = 'en';
try { const s = localStorage.getItem(KEY); if (MAP[s]) lang = s; } catch (e) {}
const PAT = [
  [/^(\d+) day streak$/, {ms:'$1 hari berturut', zh:'连续 $1 天'}],
  [/^(\d+) of (\d+) days this week$/, {ms:'$1 daripada $2 hari minggu ni', zh:'本周 $1 / $2 天'}],
  [/^(\d+) of (\d+) done/, {ms:'$1 daripada $2 siap', zh:'已完成 $1 / $2'}],
  [/^(\d+) sets · (\d+) reps/, {ms:'$1 set · $2 ulangan', zh:'$1 组 · $2 次'}],
  [/^(\d+) sets × (\d+) reps, hold (\d+)s\. (.+)$/, {ms:'$1 set × $2 ulangan, tahan $3s. $4', zh:'$1 组 × $2 次，保持 $3 秒。$4'}],
  [/^Level (\d+) · (\d+) XP to next level$/, {ms:'Tahap $1 · $2 XP ke tahap seterusnya', zh:'第 $1 级 · 还差 $2 XP 升级'}],
  [/^Hold… ([\d.]+)s$/, {ms:'Tahan… $1s', zh:'保持… $1 秒'}],
  [/^Recorded rep (\d+)/, {ms:'Ulangan dirakam $1', zh:'已录第 $1 次'}],
  [/^Saved code (\d+)$/, {ms:'Kod disimpan $1', zh:'已保存编号 $1'}],
  [/^Set (\d+) done/, {ms:'Set $1 siap', zh:'第 $1 组完成'}],
  [/^Target saved: (\d+)°$/, {ms:'Sasaran disimpan: $1°', zh:'目标已保存：$1°'}],
  [/^Peak (\d+)°/, {ms:'Puncak $1°', zh:'峰值 $1°'}],
  [/^\+(\d+) XP/, {ms:'+$1 XP', zh:'+$1 XP'}],
  [/^JS error: (.+)$/, {ms:'Ralat JS: $1', zh:'脚本错误：$1'}]
];
function applyPat(str) {
  if (lang === 'en') return null;
  for (const [re, pack] of PAT) {
    const m = str.match(re);
    if (!m) continue;
    let out = pack[lang];
    if (!out) continue;
    for (let i = 1; i < m.length; i++) out = out.replaceAll('$' + i, m[i]);
    return out;
  }
  return null;
}
function t(s) {
  if (s == null || s === '') return s;
  const str = String(s);
  if (lang === 'en') return str;
  if (MAP[lang][str] != null) return MAP[lang][str];
  const tr = str.trim();
  if (MAP[lang][tr] != null) return str.replace(tr, MAP[lang][tr]);
  const pat = applyPat(str) || applyPat(tr);
  if (pat) return pat;
  for (const k of Object.keys(MAP[lang])) {
    if (k.length >= 10 && str.startsWith(k) && MAP[lang][k]) return MAP[lang][k] + str.slice(k.length);
  }
  if (str.length > 2 && /[A-Za-z]/.test(str)) missing.add(str);
  return str;
}
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
function doText(node) {
  if (!node || node.nodeType !== 3) return;
  const p = node.parentElement;
  if (!p || p.closest('[data-no-i18n]') || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.tagName === 'CODE') return;
  const raw = node.nodeValue;
  if (!raw || !/[A-Za-z\u4e00-\u9fff]/.test(raw)) return;
  const exact = t(raw);
  if (exact !== raw) { node.nodeValue = exact; return; }
  const trimmed = raw.trim();
  if (trimmed && t(trimmed) !== trimmed) node.nodeValue = raw.replace(trimmed, t(trimmed));
}
function doAttrs(el) {
  if (!el || el.nodeType !== 1 || el.closest('[data-no-i18n]')) return;
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const v = el.getAttribute(a);
    const nv = t(v);
    if (nv !== v) el.setAttribute(a, nv);
  }
  if (el.tagName === 'OPTION' && el.textContent) {
    const x = t(el.textContent.trim());
    if (x !== el.textContent.trim()) el.textContent = x;
  }
}
function walk(root) {
  if (!root) return;
  if (root.nodeType === 3) { doText(root); return; }
  if (root.nodeType !== 1) return;
  if (root.closest && root.closest('[data-no-i18n]')) return;
  doAttrs(root);
  const kids = root.childNodes;
  for (let i = 0; i < kids.length; i++) walk(kids[i]);
}
function doTitle() {
  const tt = document.title || '';
  const parts = tt.split(/\s*[–—-]\s*/);
  if (parts.length >= 2) document.title = parts.map(t).join(' – ');
  else document.title = t(tt);
}
function selector() {
  if (document.getElementById('flexLang')) return;
  const host = document.querySelector('header') || document.body;
  const box = document.createElement('div');
  box.id = 'flexLangBox';
  box.setAttribute('data-no-i18n', '');
  const inHeader = host.tagName === 'HEADER';
  box.style.cssText = inHeader
    ? 'margin:10px 0 4px;display:flex;flex-wrap:wrap;gap:8px;align-items:center'
    : 'position:fixed;top:10px;right:10px;z-index:9999';
  box.innerHTML = '<div style="display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:linear-gradient(135deg,#0b1c2c,#1670b0);color:#fff;box-shadow:0 6px 18px rgba(22,112,176,.35);font-weight:700;font-size:13px">'
    + '<span>🌐</span>'
    + '<select id="flexLang" aria-label="Language" style="font:inherit;font-weight:700;padding:6px 10px;border-radius:999px;border:0;background:#fff;color:#12263f;cursor:pointer"></select>'
    + '</div>';
  const sel = box.querySelector('select');
  Object.entries(LANGS).forEach(([k, v]) => sel.add(new Option(v, k)));
  sel.value = lang;
  sel.onchange = () => setLang(sel.value);
  host.appendChild(box);
}
const listeners = [];
function setLang(l) {
  if (!LANGS[l]) return;
  lang = l; try { localStorage.setItem(KEY, l); } catch (e) {}
  document.documentElement.lang = l === 'zh' ? 'zh-CN' : l;
  walk(document.body); doTitle();
  const s = document.getElementById('flexLang'); if (s) s.value = l;
  listeners.forEach(f => { try { f(l); } catch (e) {} });
  report();
}
function report() {
  if (!/i18n/.test(location.hash)) return;
  let box = document.getElementById('i18nMissing');
  if (!box) {
    box = document.createElement('pre'); box.id = 'i18nMissing'; box.setAttribute('data-no-i18n', '');
    box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:35vh;overflow:auto;margin:0;padding:8px;background:#111;color:#9f9;font:12px monospace;z-index:99999;white-space:pre-wrap';
    document.body.appendChild(box);
  }
  const txt = missing.size ? ('UNTRANSLATED (' + missing.size + '):\n' + [...missing].join('\n')) : 'OK: known UI strings are translated.';
  if (box.textContent !== txt) box.textContent = txt;
}
const realAlert = window.alert.bind(window), realConfirm = window.confirm.bind(window);
window.alert = m => realAlert(t(m));
window.confirm = m => realConfirm(t(m));
function init() {
  walk(document.body); doTitle(); selector();
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.target && (m.target.id === 'i18nMissing' || (m.target.parentElement && m.target.parentElement.id === 'i18nMissing'))) continue;
      if (m.type === 'childList') m.addedNodes.forEach(n => { if (n.id !== 'i18nMissing') walk(n); });
      else if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target);
    }
    selector(); doTitle(); if (lang !== 'en') report();
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  report();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
window.FlexI18n = { t, lang: () => lang, setLang, onChange: f => listeners.push(f), speech: () => SPEECH[lang], voiceRe: () => VOICE_RE[lang], langs: LANGS };
})();
