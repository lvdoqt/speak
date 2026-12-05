import { Topic } from '../types';

export const CURRICULUM_TOPICS: Topic[] = [
  // GRADE 10 TOPICS (GDPT 2018)
  {
    id: 'g10-u1',
    grade: '10',
    title: 'Family Life',
    vietnameseTitle: 'Cuộc sống Gia đình & Chia sẻ Việc nhà',
    unit: 'Unit 1',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Thảo luận về trách nhiệm gia đình, phân chia công việc nội trợ và sự gắn kết tình cảm giữa các thế hệ trong nhà.',
    cues: [
      'What daily household chores do you usually help your parents and family with?',
      'Why is sharing family responsibilities equally beneficial for all family members?',
      'How does spending quality time together (e.g. family meals, weekend trips) strengthen family bonds?',
      'What advice would you give to teens who feel overwhelmed by academic pressure and housework?'
    ],
    keyVocabSuggestions: [
      { word: 'household chores', meaningVi: 'việc nhà', phonetics: '/ˈhaʊs.həʊld tʃɔːrz/' },
      { word: 'split the burden', meaningVi: 'san sẻ gánh nặng' },
      { word: 'family bonding', meaningVi: 'sự gắn kết gia đình' },
      { word: 'gratitude and respect', meaningVi: 'lòng biết ơn và sự tôn trọng' },
      { word: 'nurture relationships', meaningVi: 'nuôi dưỡng các mối quan hệ' }
    ]
  },
  {
    id: 'g10-u2',
    grade: '10',
    title: 'Humans and the Environment',
    vietnameseTitle: 'Con người và Môi trường Tự nhiên',
    unit: 'Unit 2',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Phân tích tác động của thói quen sinh hoạt lên môi trường và xây dựng lối sống sinh thái xanh trong học đường.',
    cues: [
      'What daily human habits are severely damaging the environment in your neighborhood?',
      'What simple eco-friendly actions (e.g. saving electricity, using cloth bags, sorting waste) can students do?',
      'How can your school organize green campaigns to plant more trees and reduce single-use plastic?',
      'Why is protecting nature vital for the health and future survival of upcoming generations?'
    ],
    keyVocabSuggestions: [
      { word: 'ecological balance', meaningVi: 'sự cân bằng sinh thái' },
      { word: 'energy-efficient appliances', meaningVi: 'thiết bị tiết kiệm năng lượng' },
      { word: 'waste sorting', meaningVi: 'phân loại rác thải' },
      { word: 'carbon emissions', meaningVi: 'khí thải carbon' },
      { word: 'environmental awareness', meaningVi: 'ý thức bảo vệ môi trường' }
    ]
  },
  {
    id: 'g10-u3',
    grade: '10',
    title: 'Music and Arts',
    vietnameseTitle: 'Âm nhạc & Nghệ thuật Trong Đời sống',
    unit: 'Unit 3',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Thể loại âm nhạc yêu thích, thần tượng truyền cảm hứng và sức mạnh của âm nhạc đối với sức khỏe tinh thần.',
    cues: [
      'What music genre (pop, classical, rock, traditional) do you love most and why?',
      'How does listening to music help you release academic stress and improve your concentration?',
      'Who is an inspiring singer or music artist you admire for their talent and charity work?',
      'Do you prefer modern international music or traditional Vietnamese musical art forms (like Quan Ho, Dan Tranh)?'
    ],
    keyVocabSuggestions: [
      { word: 'catchy melody', meaningVi: 'giai điệu bắt tai' },
      { word: 'uplift one’s spirit', meaningVi: 'nâng cao tinh thần, giải tỏa stress' },
      { word: 'musical talent', meaningVi: 'tài năng âm nhạc' },
      { word: 'traditional folk music', meaningVi: 'nhạc dân gian truyền thống' },
      { word: 'artistic expression', meaningVi: 'sự biểu đạt nghệ thuật' }
    ]
  },
  {
    id: 'g10-u4',
    grade: '10',
    title: 'For a Better Community',
    vietnameseTitle: 'Vì một Cộng đồng Tốt đẹp hơn',
    unit: 'Unit 4',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Tinh thần tình nguyện, tương thân tương ái và các dự án vì cộng đồng của học sinh THPT.',
    cues: [
      'Have you ever participated in any volunteer work or community charity project? Describe your experience.',
      'How can high school volunteers help underprivileged children, poor families, or orphanages in Viet Nam?',
      'What valuable soft skills (teamwork, empathy, communication) do young people gain through volunteering?',
      'Why is community service an essential part of becoming a compassionate citizen?'
    ],
    keyVocabSuggestions: [
      { word: 'volunteer service', meaningVi: 'hoạt động tình nguyện' },
      { word: 'underprivileged individuals', meaningVi: 'những người có hoàn cảnh khó khăn' },
      { word: 'community development', meaningVi: 'phát triển cộng đồng' },
      { word: 'empathy and compassion', meaningVi: 'sự đồng cảm và lòng nhân ái' },
      { word: 'make a tangible difference', meaningVi: 'tạo nên sự khác biệt rõ rệt' }
    ]
  },
  {
    id: 'g10-u5',
    grade: '10',
    title: 'Inventions Changing Our Lives',
    vietnameseTitle: 'Những Phát minh Thay đổi Cuộc sống',
    unit: 'Unit 5',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Sức ảnh hưởng của các phát minh công nghệ (smartphone, laptop, AI, Internet) đối với học tập và xã hội.',
    cues: [
      'In your opinion, what is the greatest technological invention in modern human history? Why?',
      'How have smartphones, computers, and the Internet revolutionized the way students learn and communicate?',
      'What are some negative consequences if teenagers become overly dependent on digital gadgets?',
      'What invention would you like scientists to develop in the future to solve global issues?'
    ],
    keyVocabSuggestions: [
      { word: 'groundbreaking invention', meaningVi: 'phát minh mang tính đột phá' },
      { word: 'technological innovation', meaningVi: 'đổi mới công nghệ' },
      { word: 'digital connectivity', meaningVi: 'sự kết nối số' },
      { word: 'enhance productivity', meaningVi: 'nâng cao năng suất' },
      { word: 'over-reliance on technology', meaningVi: 'sự phụ thuộc quá mức vào công nghệ' }
    ]
  },
  {
    id: 'g10-u6',
    grade: '10',
    title: 'Gender Equality',
    vietnameseTitle: 'Bình đẳng Giới Trong Xã hội Hiện đại',
    unit: 'Unit 6',
    textbook: 'Friends Global',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Thúc đẩy bình đẳng giới trong giáo dục, việc làm và phá bỏ các định kiến giới truyền thống.',
    cues: [
      'Why is gender equality essential for a just, modern, and developed society?',
      'What traditional stereotypes about women and men still persist in some families or workplaces?',
      'Why should both girls and boys have equal access to STEM education, sports, and leadership roles?',
      'What practical measures can high schools implement to eliminate gender bias and discrimination?'
    ],
    keyVocabSuggestions: [
      { word: 'gender discrimination', meaningVi: 'sự phân biệt đối xử theo giới' },
      { word: 'equal opportunities', meaningVi: 'cơ hội bình đẳng' },
      { word: 'break gender stereotypes', meaningVi: 'phá vỡ các định kiến giới' },
      { word: 'women empowerment', meaningVi: 'trao quyền cho phụ nữ' },
      { word: 'inclusive environment', meaningVi: 'môi trường hòa nhập' }
    ]
  },
  {
    id: 'g10-u7',
    grade: '10',
    title: 'New Ways to Learn',
    vietnameseTitle: 'Các Phương pháp Học tập Mới & Công nghệ Số',
    unit: 'Unit 8',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Ứng dụng công nghệ, học trực tuyến (E-learning), AI và các phương pháp học tập chủ động thông minh.',
    cues: [
      'How do you utilize digital apps, AI study tools, and the Internet to improve your English skills?',
      'What are the main advantages and challenges of online learning (blended learning) compared to traditional classrooms?',
      'What study habits or time management tips help you learn independently and efficiently at home?',
      'How will digital classrooms look in the future for high school students?'
    ],
    keyVocabSuggestions: [
      { word: 'blended learning', meaningVi: 'học tập kết hợp (trực tiếp & trực tuyến)' },
      { word: 'autonomous learner', meaningVi: 'người học tự chủ' },
      { word: 'educational applications', meaningVi: 'ứng dụng giáo dục' },
      { word: 'critical thinking skills', meaningVi: 'kỹ năng tư duy phản biện' },
      { word: 'interactive learning', meaningVi: 'học tập có tính tương tác cao' }
    ]
  },
  {
    id: 'g10-u8',
    grade: '10',
    title: 'Ecotourism',
    vietnameseTitle: 'Du lịch Sinh thái Bền vững',
    unit: 'Unit 10',
    textbook: 'Bright',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Phát triển du lịch sinh thái gắn liền với bảo tồn đa dạng sinh học và văn hóa địa phương.',
    cues: [
      'What is ecotourism and how is it different from ordinary mass tourism?',
      'Name an ideal eco-tourism spot in Viet Nam (e.g. Phong Nha - Ke Bang, Cat Ba, Ba Be) and its attractions.',
      'How does responsible tourism help protect local flora, fauna, and cultural heritage?',
      'What code of conduct should tourists strictly follow when visiting national parks and nature reserves?'
    ],
    keyVocabSuggestions: [
      { word: 'sustainable tourism', meaningVi: 'du lịch bền vững' },
      { word: 'biodiversity conservation', meaningVi: 'bảo tồn đa dạng sinh học' },
      { word: 'nature reserves', meaningVi: 'các khu bảo tồn thiên nhiên' },
      { word: 'responsible travel', meaningVi: 'du lịch có trách nhiệm' },
      { word: 'minimal ecological footprint', meaningVi: 'dấu chân sinh thái tối thiểu' }
    ]
  },

  // GRADE 11 TOPICS
  {
    id: 'g11-u1',
    grade: '11',
    title: 'A Long and Healthy Life',
    vietnameseTitle: 'Sống lâu và Khỏe mạnh',
    unit: 'Unit 1',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Thảo luận về lối sống lành mạnh, thói quen ăn uống cân bằng, tập luyện thể thao và chăm sóc sức khỏe tinh thần ở lứa tuổi học sinh.',
    cues: [
      'What dietary habits and daily routines contribute to physical fitness and longevity?',
      'How does regular exercise prevent chronic diseases and boost our immune system?',
      'What advice would you give to teenagers struggling with academic stress or poor sleep?',
      'How can schools and families encourage a healthy lifestyle for students?'
    ],
    keyVocabSuggestions: [
      { word: 'life expectancy', meaningVi: 'tuổi thọ', phonetics: '/ˈlaɪf ɪkˌspek.tən.si/' },
      { word: 'immune system', meaningVi: 'hệ miễn dịch', phonetics: '/ɪˈmjuːn ˌsɪs.təm/' },
      { word: 'sedentary lifestyle', meaningVi: 'lối sống ít vận động', phonetics: '/ˈsed.ən.tər.i ˈlaɪf.staɪl/' },
      { word: 'nutritious diet', meaningVi: 'chế độ ăn bổ dưỡng', phonetics: '/njuːˈtrɪʃ.əs ˈdaɪ.ət/' },
      { word: 'relieve stress', meaningVi: 'giải tỏa căng thẳng', phonetics: '/rɪˈliːv stres/' }
    ]
  },
  {
    id: 'g11-u2',
    grade: '11',
    title: 'The Generation Gap',
    vietnameseTitle: 'Khoảng cách Thế hệ',
    unit: 'Unit 2',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Phân tích sự khác biệt về quan điểm, lựa chọn nghề nghiệp và phong cách sống giữa cha mẹ và con cái trong gia đình Việt Nam.',
    cues: [
      'What are the most frequent disagreements between Vietnamese teenagers and their parents?',
      'How do views on career choices, fashion, and social media differ between generations?',
      'Why is open communication and active listening essential to bridge the gap?',
      'What should both parents and children do to maintain mutual respect and harmony?'
    ],
    keyVocabSuggestions: [
      { word: 'traditional values', meaningVi: 'các giá trị truyền thống' },
      { word: 'mutual understanding', meaningVi: 'sự thấu hiểu lẫn nhau' },
      { word: 'impose one’s views', meaningVi: 'áp đặt quan điểm lên người khác' },
      { word: 'open-mindedness', meaningVi: 'tinh thần cởi mở' },
      { word: 'curfew', meaningVi: 'giờ giới nghiêm gia đình' }
    ]
  },
  {
    id: 'g11-u3',
    grade: '11',
    title: 'Cities of the Future',
    vietnameseTitle: 'Thành phố Tương lai',
    unit: 'Unit 3',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Hình dung về các đô thị thông minh, hạ tầng xanh và công nghệ hiện đại phục vụ cư dân trong tương lai.',
    cues: [
      'How will smart technologies and AI improve urban transportation and living conditions?',
      'What eco-friendly features (green rooftops, solar panels) should future buildings have?',
      'How will future cities tackle air pollution and municipal waste?',
      'Would you prefer living in a high-tech smart city or in a quiet countryside? Why?'
    ],
    keyVocabSuggestions: [
      { word: 'sustainable infrastructure', meaningVi: 'hạ tầng bền vững' },
      { word: 'carbon footprint', meaningVi: 'dấu chân carbon' },
      { word: 'renewable energy sources', meaningVi: 'các nguồn năng lượng tái tạo' },
      { word: 'eco-friendly transit', meaningVi: 'giao thông thân thiện môi trường' },
      { word: 'urban planning', meaningVi: 'quy hoạch đô thị' }
    ]
  },
  {
    id: 'g11-u4',
    grade: '11',
    title: 'ASEAN and Viet Nam',
    vietnameseTitle: 'ASEAN và Việt Nam',
    unit: 'Unit 4',
    textbook: 'Friends Global',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Vai trò, đóng góp và cơ hội hội nhập của Việt Nam cùng thế hệ trẻ trong Cộng đồng ASEAN.',
    cues: [
      'What key role has Viet Nam played in the development and unity of ASEAN?',
      'How do ASEAN educational exchange programs benefit high school and university students?',
      'What should Vietnamese youth do to preserve national identity while integrating regionally?',
      'Which ASEAN country would you most like to visit to learn about its culture, and why?'
    ],
    keyVocabSuggestions: [
      { word: 'regional integration', meaningVi: 'hội nhập khu vực' },
      { word: 'cultural exchange', meaningVi: 'giao lưu văn hóa' },
      { word: 'socio-economic cooperation', meaningVi: 'hợp tác kinh tế - xã hội' },
      { word: 'youth empowerment', meaningVi: 'trao quyền cho giới trẻ' },
      { word: 'solidarity', meaningVi: 'tinh thần đoàn kết' }
    ]
  },
  {
    id: 'g11-u5',
    grade: '11',
    title: 'Global Warming',
    vietnameseTitle: 'Sự nóng lên Toàn cầu',
    unit: 'Unit 5',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Nguyên nhân, hậu quả và các giải pháp cấp bách đối phó với biến đổi khí hậu tại Việt Nam và trên thế giới.',
    cues: [
      'What human activities are the major contributors to global warming and greenhouse gases?',
      'How does climate change directly impact Viet Nam (e.g., floods, salinization in Mekong Delta)?',
      'What practical actions can high school students take in daily life to conserve energy?',
      'Why is global collaboration essential to meet emission reduction targets?'
    ],
    keyVocabSuggestions: [
      { word: 'greenhouse gas emissions', meaningVi: 'khí thải nhà kính' },
      { word: 'extreme weather events', meaningVi: 'các hiện tượng thời tiết cực đoan' },
      { word: 'deforestation', meaningVi: 'nạn phá rừng' },
      { word: 'energy conservation', meaningVi: 'sự tiết kiệm năng lượng' },
      { word: 'climate mitigation', meaningVi: 'giảm nhẹ biến đổi khí hậu' }
    ]
  },
  {
    id: 'g11-u6',
    grade: '11',
    title: 'Preserving Our Heritage',
    vietnameseTitle: 'Bảo tồn Di sản Văn hóa',
    unit: 'Unit 6',
    textbook: 'Bright',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Bảo tồn và quảng bá di sản văn hóa vật thể và phi vật thể của Việt Nam tới bạn bè quốc tế.',
    cues: [
      'Why is it vital to preserve tangible and intangible cultural heritage in Viet Nam?',
      'Mention a specific Vietnamese heritage (e.g. Ha Long Bay, Hue Monuments, Quan Ho) and its significance.',
      'What threats do historical sites face from mass tourism or commercialization?',
      'How can students use digital media and storytelling to promote Vietnamese heritage globally?'
    ],
    keyVocabSuggestions: [
      { word: 'intangible heritage', meaningVi: 'di sản phi vật thể' },
      { word: 'historical monument', meaningVi: 'di tích lịch sử' },
      { word: 'cultural preservation', meaningVi: 'bảo tồn văn hóa' },
      { word: 'sustainable tourism', meaningVi: 'du lịch bền vững' },
      { word: 'pass down through generations', meaningVi: 'truyền qua các thế hệ' }
    ]
  },

  // GRADE 12 TOPICS
  {
    id: 'g12-u1',
    grade: '12',
    title: 'Life Stories',
    vietnameseTitle: 'Những Câu chuyện Cuộc đời',
    unit: 'Unit 1',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Kể về tấm gương truyền cảm hứng, tinh thần vượt khó và bài học quý giá cho bản thân.',
    cues: [
      'Who is an inspiring person (historical figure, scientist, or everyday hero) you admire most?',
      'What major obstacles, poverty, or setbacks did this person overcome in their journey?',
      'What outstanding qualities (resilience, kindness, dedication) define their character?',
      'What valuable life lesson have you learned from their biography?'
    ],
    keyVocabSuggestions: [
      { word: 'unwavering determination', meaningVi: 'lòng quyết tâm kiên định' },
      { word: 'overcome adversity', meaningVi: 'vượt qua nghịch cảnh' },
      { word: 'inspirational role model', meaningVi: 'tấm gương truyền cảm hứng' },
      { word: 'selfless devotion', meaningVi: 'sự cống hiến quên mình' },
      { word: 'leave a lasting legacy', meaningVi: 'để lại di sản lâu dài' }
    ]
  },
  {
    id: 'g12-u2',
    grade: '12',
    title: 'A Multicultural World',
    vietnameseTitle: 'Thế giới Đa văn hóa',
    unit: 'Unit 2',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Sự đa dạng văn hóa toàn cầu, tôn trọng sự khác biệt và gìn giữ bản sắc dân tộc trong thời kỳ hội nhập.',
    cues: [
      'Why is cultural diversity considered a strength for modern globalized societies?',
      'How can people from diverse cultural backgrounds avoid cultural misunderstandings or stereotyping?',
      'What cultural traditions in Viet Nam should young people proudly share with the world?',
      'What does it mean to be a responsible "global citizen" today?'
    ],
    keyVocabSuggestions: [
      { word: 'cultural assimilation', meaningVi: 'sự đồng hóa văn hóa' },
      { word: 'ethnic diversity', meaningVi: 'sự đa dạng dân tộc' },
      { word: 'cross-cultural competence', meaningVi: 'năng lực thấu hiểu đa văn hóa' },
      { word: 'national identity', meaningVi: 'bản sắc dân tộc' },
      { word: 'stereotypical view', meaningVi: 'cái nhìn rập khuôn' }
    ]
  },
  {
    id: 'g12-u3',
    grade: '12',
    title: 'Green Living',
    vietnameseTitle: 'Lối sống Xanh',
    unit: 'Unit 3',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Tiêu dùng thông minh, hạn chế rác thải nhựa và các sáng kiến sống xanh trong trường học và gia đình.',
    cues: [
      'What does "green living" mean to you, and what small changes have you made in your daily routine?',
      'Why is single-use plastic pollution a critical environmental hazard in Viet Nam?',
      'How can high schools organize effective recycling campaigns and green club projects?',
      'Do you believe green products are affordable and accessible to everyone? Why or why not?'
    ],
    keyVocabSuggestions: [
      { word: 'single-use plastics', meaningVi: 'đồ nhựa dùng một lần' },
      { word: 'biodegradable packaging', meaningVi: 'bao bì tự phân hủy sinh học' },
      { word: 'zero-waste lifestyle', meaningVi: 'lối sống không rác thải' },
      { word: 'eco-conscious consumer', meaningVi: 'người tiêu dùng có ý thức sinh thái' },
      { word: 'circular economy', meaningVi: 'kinh tế tuần hoàn' }
    ]
  },
  {
    id: 'g12-u4',
    grade: '12',
    title: 'Urbanisation',
    vietnameseTitle: 'Đô thị hóa',
    unit: 'Unit 4',
    textbook: 'Friends Global',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Làn sóng di cư từ nông thôn ra thành thị, áp lực hạ tầng tại các đô thị lớn như Hà Nội, TP.HCM và giải pháp.',
    cues: [
      'What are the primary "push and pull factors" that attract rural workers and students to megacities?',
      'What major challenges do cities like Hanoi and Ho Chi Minh City face due to rapid urban growth?',
      'How does overpopulation affect housing affordability, traffic congestion, and air quality?',
      'What strategies should city authorities implement to ensure balanced regional development?'
    ],
    keyVocabSuggestions: [
      { word: 'rural-to-urban migration', meaningVi: 'di cư từ nông thôn ra thành thị' },
      { word: 'overburdened infrastructure', meaningVi: 'hạ tầng quá tải' },
      { word: 'traffic congestion', meaningVi: 'ùn tắc giao thông' },
      { word: 'slum settlements', meaningVi: 'khu ổ chuột' },
      { word: 'standard of living', meaningVi: 'chất lượng cuộc sống' }
    ]
  },
  {
    id: 'g12-u5',
    grade: '12',
    title: 'The World of Work',
    vietnameseTitle: 'Thế giới Việc làm',
    unit: 'Unit 5',
    textbook: 'Global Success',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Định hướng nghề nghiệp sau khi tốt nghiệp THPT, phát triển kỹ năng mềm và chuẩn bị cho thị trường lao động 4.0.',
    cues: [
      'What profession or field of study do you plan to pursue after graduating from high school? Why?',
      'Besides academic qualifications, what essential soft skills (critical thinking, communication, adaptability) are required?',
      'How is digital transformation changing traditional jobs and workplace culture?',
      'What steps can high school students take right now to prepare for their dream careers?'
    ],
    keyVocabSuggestions: [
      { word: 'career prospects', meaningVi: 'triển vọng nghề nghiệp' },
      { word: 'adaptability', meaningVi: 'khả năng thích ứng' },
      { word: 'interpersonal skills', meaningVi: 'kỹ năng giao tiếp ứng xử' },
      { word: 'work-life balance', meaningVi: 'cân bằng công việc - cuộc sống' },
      { word: 'job market competitiveness', meaningVi: 'năng lực cạnh tranh thị trường việc làm' }
    ]
  },
  {
    id: 'g12-u6',
    grade: '12',
    title: 'Artificial Intelligence',
    vietnameseTitle: 'Trí tuệ Nhân tạo',
    unit: 'Unit 6',
    textbook: 'Bright',
    prepTimeMinutes: 1,
    speakingTimeRange: '1 - 5 minutes',
    contextVi: 'Ứng dụng của trí tuệ nhân tạo trong học tập, y tế, đời sống cùng các thách thức đạo đức và trách nhiệm của học sinh.',
    cues: [
      'In what everyday ways are AI applications (e.g. language tools, smart assistants) helping high school students learn?',
      'What concerns exist regarding academic dishonesty or over-dependence on generative AI?',
      'Will AI replace human jobs, or will it create new creative opportunities? Give reasons.',
      'How can schools educate students on using AI responsibly, critically, and ethically?'
    ],
    keyVocabSuggestions: [
      { word: 'technological breakthrough', meaningVi: 'đột phá công nghệ' },
      { word: 'ethical considerations', meaningVi: 'những vấn đề đạo đức' },
      { word: 'automated algorithms', meaningVi: 'thuật toán tự động hóa' },
      { word: 'personalized learning', meaningVi: 'học tập cá nhân hóa' },
      { word: 'critical thinking', meaningVi: 'tư duy phản biện' }
    ]
  }
];

export const CEFR_VSTEP_DESCRIPTIONS: Record<string, { labelVi: string; descriptionVi: string; color: string }> = {
  'A2': {
    labelVi: 'Bậc 2 VSTEP (A2)',
    descriptionVi: 'Giao tiếp cơ bản về các chủ đề quen thuộc, câu còn đơn giản, phát âm còn một số lỗi âm cuối và nhấn trọng âm.',
    color: 'amber'
  },
  'A2+': {
    labelVi: 'Bậc 2+ VSTEP (Tiệm cận B1)',
    descriptionVi: 'Bắt đầu dùng được câu ghép, vốn từ mở rộng nhưng còn ngập ngừng khi triển khai ý phức tạp.',
    color: 'amber'
  },
  'B1': {
    labelVi: 'Bậc 3 VSTEP (Đạt chuẩn Tốt nghiệp THPT GDPT 2018)',
    descriptionVi: 'Trình bày rõ ràng mạch lạc 3 phần, phát âm tương đối chuẩn, dùng liên từ chuyển ý và các thì ngữ pháp cốt lõi.',
    color: 'emerald'
  },
  'B1+': {
    labelVi: 'Bậc 3+ VSTEP (Vượt chuẩn B1)',
    descriptionVi: 'Phát âm tự nhiên, nhấn âm đúng từ nhiều âm tiết, sử dụng collocations phong phú và triển khai ví dụ thuyết phục.',
    color: 'blue'
  },
  'B2': {
    labelVi: 'Bậc 4 VSTEP (B2 - Học sinh giỏi / IELTS 5.5 - 6.5)',
    descriptionVi: 'Nói lưu loát, ngữ điệu tự nhiên, từ vựng học thuật chuyên sâu và ngữ pháp câu phức đa dạng, phản xạ xuất sắc.',
    color: 'indigo'
  }
};
