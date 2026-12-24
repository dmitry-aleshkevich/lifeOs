// Подписи на языке каждой стороны. Порядок — KEYS.
const KEYS = ['name', 'speak', 'hint', 'after', 'listen', 'other', 'busy', 'done', 'send', 'cancel', 'retry', 'turn'];
const T = {
  ru: ['Русский', 'Говорить', 'Нажми кнопку и говори', 'Замолчишь — переведу сам', 'Слушаю…', 'Собеседник говорит…', 'Перевожу…', 'Готово', 'Перевести', 'Отмена', 'Не получилось. Попробуй ещё раз', 'Поверни телефон к себе'],
  en: ['English', 'Speak', 'Tap the button and speak', 'I’ll translate when you stop', 'Listening…', 'The other person is speaking…', 'Translating…', 'Done', 'Translate', 'Cancel', 'That didn’t work. Please try again', 'Turn the phone towards you'],
  es: ['Español', 'Hablar', 'Pulsa el botón y habla', 'Cuando termines, lo traduzco', 'Escuchando…', 'La otra persona está hablando…', 'Traduciendo…', 'Listo', 'Traducir', 'Cancelar', 'No ha funcionado. Inténtalo de nuevo', 'Gira el teléfono hacia ti'],
  de: ['Deutsch', 'Sprechen', 'Taste antippen und sprechen', 'Nach einer Pause übersetze ich', 'Ich höre zu…', 'Ihr Gegenüber spricht…', 'Wird übersetzt…', 'Fertig', 'Übersetzen', 'Abbrechen', 'Das hat nicht geklappt. Bitte noch einmal', 'Drehen Sie das Telefon zu sich'],
  fr: ['Français', 'Parler', 'Appuyez et parlez', 'Je traduis dès que vous vous arrêtez', 'J’écoute…', 'Votre interlocuteur parle…', 'Traduction…', 'Terminé', 'Traduire', 'Annuler', 'Cela n’a pas marché. Réessayez', 'Tournez le téléphone vers vous'],
  it: ['Italiano', 'Parla', 'Tocca il pulsante e parla', 'Quando smetti, traduco', 'Ascolto…', 'L’altra persona sta parlando…', 'Traduzione…', 'Fatto', 'Traduci', 'Annulla', 'Non ha funzionato. Riprova', 'Gira il telefono verso di te'],
  pt: ['Português', 'Falar', 'Toque no botão e fale', 'Quando parar, eu traduzo', 'Ouvindo…', 'A outra pessoa está falando…', 'Traduzindo…', 'Pronto', 'Traduzir', 'Cancelar', 'Não funcionou. Tente de novo', 'Vire o telefone para você'],
  pl: ['Polski', 'Mów', 'Naciśnij przycisk i mów', 'Gdy skończysz, przetłumaczę', 'Słucham…', 'Druga osoba mówi…', 'Tłumaczę…', 'Gotowe', 'Przetłumacz', 'Anuluj', 'Nie udało się. Spróbuj ponownie', 'Obróć telefon do siebie'],
  uk: ['Українська', 'Говорити', 'Натисніть кнопку й говоріть', 'Замовкнете — перекладу', 'Слухаю…', 'Співрозмовник говорить…', 'Перекладаю…', 'Готово', 'Перекласти', 'Скасувати', 'Не вийшло. Спробуйте ще раз', 'Поверніть телефон до себе'],
  tr: ['Türkçe', 'Konuş', 'Düğmeye dokunup konuşun', 'Susunca çeviririm', 'Dinliyorum…', 'Karşınızdaki konuşuyor…', 'Çevriliyor…', 'Tamam', 'Çevir', 'İptal', 'Olmadı. Tekrar deneyin', 'Telefonu kendinize çevirin'],
  ar: ['العربية', 'تحدث', 'اضغط الزر وتحدث', 'عندما تتوقف سأترجم', 'أستمع…', 'الشخص الآخر يتحدث…', 'جارٍ الترجمة…', 'تم', 'ترجم', 'إلغاء', 'لم ينجح ذلك. حاول مرة أخرى', 'أدر الهاتف نحوك'],
  he: ['עברית', 'לדבר', 'לחצו על הכפתור ודברו', 'כשתפסיקו, אתרגם', 'מקשיב…', 'האדם השני מדבר…', 'מתרגם…', 'סיום', 'תרגום', 'ביטול', 'זה לא הצליח. נסו שוב', 'סובבו את הטלפון אליכם'],
  ka: ['ქართული', 'საუბარი', 'დააჭირეთ ღილაკს და ისაუბრეთ', 'როცა გაჩერდებით, ვთარგმნი', 'გისმენთ…', 'თანამოსაუბრე ლაპარაკობს…', 'ითარგმნება…', 'მზადაა', 'თარგმნა', 'გაუქმება', 'ვერ მოხერხდა. სცადეთ ხელახლა', 'მოატრიალეთ ტელეფონი თქვენკენ'],
  hy: ['Հայերեն', 'Խոսել', 'Սեղմեք կոճակը և խոսեք', 'Երբ լռեք, կթարգմանեմ', 'Լսում եմ…', 'Զրուցակիցը խոսում է…', 'Թարգմանվում է…', 'Պատրաստ է', 'Թարգմանել', 'Չեղարկել', 'Չստացվեց։ Փորձեք նորից', 'Շրջեք հեռախոսը դեպի ձեզ'],
  kk: ['Қазақша', 'Сөйлеу', 'Түймені басып, сөйлеңіз', 'Тоқтағанда аударамын', 'Тыңдап тұрмын…', 'Әңгімелесуші сөйлеп жатыр…', 'Аударылуда…', 'Дайын', 'Аудару', 'Болдырмау', 'Болмады. Қайталап көріңіз', 'Телефонды өзіңізге бұрыңыз'],
  sr: ['Srpski', 'Govori', 'Pritisnite dugme i govorite', 'Kad zastanete, prevodim', 'Slušam…', 'Sagovornik govori…', 'Prevodim…', 'Gotovo', 'Prevedi', 'Otkaži', 'Nije uspelo. Pokušajte ponovo', 'Okrenite telefon ka sebi'],
  el: ['Ελληνικά', 'Μίλησε', 'Πατήστε το κουμπί και μιλήστε', 'Μόλις σταματήσετε, μεταφράζω', 'Ακούω…', 'Ο συνομιλητής μιλάει…', 'Μετάφραση…', 'Έτοιμο', 'Μετάφραση', 'Ακύρωση', 'Δεν πέτυχε. Δοκιμάστε ξανά', 'Γυρίστε το τηλέφωνο προς εσάς'],
  zh: ['中文', '说话', '按下按钮说话', '停下后自动翻译', '正在听…', '对方正在说话…', '正在翻译…', '完成', '翻译', '取消', '没有成功，请再试一次', '请把手机转向自己'],
  ja: ['日本語', '話す', 'ボタンを押して話してください', '話し終えると翻訳します', '聞いています…', '相手が話しています…', '翻訳中…', '完了', '翻訳', 'キャンセル', 'うまくいきませんでした。もう一度お試しください', 'スマホを自分の方へ向けてください'],
  ko: ['한국어', '말하기', '버튼을 누르고 말하세요', '말을 멈추면 번역해 드려요', '듣고 있어요…', '상대방이 말하고 있어요…', '번역 중…', '완료', '번역', '취소', '잘 안 됐어요. 다시 해 주세요', '휴대폰을 본인 쪽으로 돌려 주세요'],
  th: ['ไทย', 'พูด', 'แตะปุ่มแล้วพูด', 'เมื่อหยุดพูดจะแปลให้เอง', 'กำลังฟัง…', 'อีกฝ่ายกำลังพูด…', 'กำลังแปล…', 'เสร็จ', 'แปล', 'ยกเลิก', 'ไม่สำเร็จ ลองอีกครั้ง', 'หันโทรศัพท์เข้าหาคุณ'],
  vi: ['Tiếng Việt', 'Nói', 'Nhấn nút rồi nói', 'Khi bạn ngừng nói, máy sẽ tự dịch', 'Đang nghe…', 'Người đối diện đang nói…', 'Đang dịch…', 'Xong', 'Dịch', 'Hủy', 'Không được rồi. Vui lòng thử lại', 'Xoay điện thoại về phía bạn'],
  id: ['Indonesia', 'Bicara', 'Ketuk tombol lalu bicara', 'Saat berhenti, saya terjemahkan', 'Mendengarkan…', 'Lawan bicara sedang berbicara…', 'Menerjemahkan…', 'Selesai', 'Terjemahkan', 'Batal', 'Tidak berhasil. Coba lagi', 'Putar ponsel ke arah Anda'],
  hi: ['हिन्दी', 'बोलें', 'बटन दबाकर बोलें', 'रुकते ही अनुवाद हो जाएगा', 'सुन रहा है…', 'सामने वाला व्यक्ति बोल रहा है…', 'अनुवाद हो रहा है…', 'हो गया', 'अनुवाद करें', 'रद्द करें', 'नहीं हो पाया। फिर कोशिश करें', 'फ़ोन अपनी ओर घुमाएँ'],
};
export const UI = Object.fromEntries(Object.entries(T).map(([code, list]) => [code, Object.fromEntries(KEYS.map((k, i) => [k, list[i]]))]));
export const LANGS = {
  ru: 'Русский', en: 'Английский', es: 'Испанский', de: 'Немецкий', fr: 'Французский', it: 'Итальянский', pt: 'Португальский',
  pl: 'Польский', uk: 'Украинский', tr: 'Турецкий', ar: 'Арабский', he: 'Иврит', ka: 'Грузинский', hy: 'Армянский', kk: 'Казахский',
  sr: 'Сербский', el: 'Греческий', zh: 'Китайский', ja: 'Японский', ko: 'Корейский', th: 'Тайский', vi: 'Вьетнамский', id: 'Индонезийский', hi: 'Хинди',
};
