export type SupportedLanguageCode =
  | 'en-IN'
  | 'hi-IN'
  | 'bn-IN'
  | 'ta-IN'
  | 'te-IN'
  | 'kn-IN'
  | 'ml-IN'
  | 'mr-IN'
  | 'gu-IN'
  | 'pa-IN'
  | 'od-IN';

export function normalizeLanguageCode(code?: string | null): SupportedLanguageCode {
  switch (code) {
    case 'hi-IN':
    case 'bn-IN':
    case 'ta-IN':
    case 'te-IN':
    case 'kn-IN':
    case 'ml-IN':
    case 'mr-IN':
    case 'gu-IN':
    case 'pa-IN':
    case 'od-IN':
      return code;
    default:
      return 'en-IN';
  }
}

export function getWakeGreetings(languageCode: string | undefined, parent: string, baby: string): string[] {
  const lang = normalizeLanguageCode(languageCode);
  switch (lang) {
    case 'hi-IN':
      return [
        `नमस्ते ${parent}, आज ${baby} क्या कर रहा है?`,
        `नमस्ते ${parent}! अभी ${baby} की कौन-सी प्यारी याद सहेजनी है?`,
        `अरे ${parent}! क्या ${baby} ने आज कोई नई बात सीखी?`,
        `नमस्ते! ${baby} का कोई खास पल सहेजने के लिए तैयार हैं?`,
      ];
    case 'bn-IN':
      return [
        `নমস্কার ${parent}, আজ ${baby} কী করছে?`,
        `হ্যালো ${parent}! ${baby}-এর কোন সুন্দর মুহূর্তটা আজ লিখে রাখব?`,
        `নমস্কার! ${baby}-এর আজকের কোনো বিশেষ মুহূর্ত সেভ করব?`,
      ];
    case 'ta-IN':
      return [
        `வணக்கம் ${parent}, இன்று ${baby} என்ன செய்கிறார்?`,
        `ஹலோ ${parent}! ${baby}-யின் எந்த அழகான நினைவை இப்போது பதிவு செய்யலாம்?`,
        `வணக்கம்! ${baby}-யின் சிறப்பான தருணத்தைச் சேமிக்கத் தயாரா?`,
      ];
    case 'te-IN':
      return [
        `నమస్కారం ${parent}, ఈరోజు ${baby} ఏం చేస్తున్నారు?`,
        `హలో ${parent}! ఇప్పుడు ${baby} గురించి ఏ మధురమైన జ్ఞాపకాన్ని సేవ్ చేద్దాం?`,
        `నమస్కారం! ${baby} ప్రత్యేక క్షణాన్ని నమోదు చేయడానికి సిద్ధమా?`,
      ];
    case 'kn-IN':
      return [
        `ನಮಸ್ಕಾರ ${parent}, ಇಂದು ${baby} ಏನು ಮಾಡುತ್ತಿದ್ದಾರೆ?`,
        `ಹಲೋ ${parent}! ಈಗ ${baby} ಅವರ ಯಾವ ಸುಂದರ ನೆನಪನ್ನು ಉಳಿಸೋಣ?`,
        `ನಮಸ್ಕಾರ! ${baby} ಅವರ ವಿಶೇಷ ಕ್ಷಣವನ್ನು ದಾಖಲಿಸಲು ಸಿದ್ಧರಿದ್ದೀರಾ?`,
      ];
    case 'ml-IN':
      return [
        `നമസ്കാരം ${parent}, ഇന്ന് ${baby} എന്താണ് ചെയ്യുന്നത്?`,
        `ഹലോ ${parent}! ${baby}-യുടെ ഏത് മനോഹരമായ ഓർമ്മയാണ് ഇപ്പോൾ സൂക്ഷിക്കേണ്ടത്?`,
        `നമസ്കാരം! ${baby}-യുടെ ഒരു പ്രത്യേക നിമിഷം രേഖപ്പെടുത്താൻ തയ്യാറാണോ?`,
      ];
    case 'mr-IN':
      return [
        `नमस्कार ${parent}, आज ${baby} काय करत आहे?`,
        `हॅलो ${parent}! आता ${baby} ची कोणती गोड आठवण जपायची आहे?`,
        `नमस्कार! ${baby} चा खास क्षण नोंदवायला तयार आहात का?`,
      ];
    case 'gu-IN':
      return [
        `નમસ્તે ${parent}, આજે ${baby} શું કરી રહ્યું છે?`,
        `હેલો ${parent}! અત્યારે ${baby} ની કઈ સુંદર યાદ સાચવવી છે?`,
        `નમસ્તે! ${baby} ની ખાસ પળ નોંધવા માટે તૈયાર છો?`,
      ];
    case 'pa-IN':
      return [
        `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${parent}, ਅੱਜ ${baby} ਕੀ ਕਰ ਰਿਹਾ ਹੈ?`,
        `ਹੈਲੋ ${parent}! ਹੁਣ ${baby} ਦੀ ਕਿਹੜੀ ਪਿਆਰੀ ਯਾਦ ਸਾਂਭਣੀ ਹੈ?`,
        `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ${baby} ਦਾ ਖਾਸ ਪਲ ਦਰਜ ਕਰਨ ਲਈ ਤਿਆਰ ਹੋ?`,
      ];
    case 'od-IN':
      return [
        `ନମସ୍କାର ${parent}, ଆଜି ${baby} କଣ କରୁଛି?`,
        `ହାଲୋ ${parent}! ଏବେ ${baby} ର କେଉଁ ସୁନ୍ଦର ସ୍ମୃତି ସାଇତି ରଖିବା?`,
        `ନମସ୍କାର! ${baby} ର ଏକ ବିଶେଷ ମୁହୂର୍ତ୍ତ ଲେଖିବାକୁ ପ୍ରସ୍ତୁତ କି?`,
      ];
    default:
      return [
        `Hey ${parent}, what is ${baby} doing today?`,
        `Hello ${parent}! What wonderful memory are we recording for ${baby} right now?`,
        `Hi there ${parent}! Did ${baby} do anything exciting or learn a new trick?`,
        `Hey ${parent}, how is ${baby} doing this fine day?`,
        `Hello! Ready to log a special milestone for ${baby}?`,
      ];
  }
}

export function getHandsFreeReadyCaption(languageCode: string | undefined, wakeSupported: boolean): string {
  const lang = normalizeLanguageCode(languageCode);
  if (!wakeSupported) {
    switch (lang) {
      case 'hi-IN': return 'माइक तैयार है! जब चाहें जया से बात करने के लिए बटन दबाएँ।';
      case 'bn-IN': return 'মাইক প্রস্তুত! যখন ইচ্ছা জয়ার সাথে কথা বলতে ট্যাপ করুন।';
      case 'ta-IN': return 'மைக் தயார்! பேச விரும்பும்போது தட்டவும்.';
      case 'te-IN': return 'మైక్ సిద్ధంగా ఉంది! మాట్లాడటానికి ట్యాప్ చేయండి.';
      case 'kn-IN': return 'ಮೈಕ್ ಸಿದ್ಧವಾಗಿದೆ! ಮಾತನಾಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.';
      case 'ml-IN': return 'മൈക്ക് തയ്യാർ! സംസാരിക്കാൻ ടാപ്പ് ചെയ്യുക.';
      case 'mr-IN': return 'माइक तयार आहे! बोलायचे तेव्हा टॅप करा.';
      case 'gu-IN': return 'માઇક તૈયાર છે! બોલવા માટે ટૅપ કરો.';
      case 'pa-IN': return 'ਮਾਈਕ ਤਿਆਰ ਹੈ! ਗੱਲ ਕਰਨ ਲਈ ਟੈਪ ਕਰੋ।';
      case 'od-IN': return 'ମାଇକ୍ ପ୍ରସ୍ତୁਤ ଅଛି! କଥା ହେବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ।';
      default: return 'Mic ready! Tap Talk to Jaya whenever your hands are free.';
    }
  }
  switch (lang) {
    case 'hi-IN': return 'कोई भी पल सहेजने के लिए कभी भी "नमस्ते जया" या "जया" कहें।';
    case 'bn-IN': return 'যেকোনো মুহূর্ত সেভ করতে "জয়া" বলুন।';
    case 'ta-IN': return 'எந்த நினைவையும் சேமிக்க எப்போது வேண்டுமானாலும் "ஜெயா" என்று சொல்லுங்கள்.';
    case 'te-IN': return 'ఏ క్షణాన్నైనా సేవ్ చేయడానికి ఎప్పుడైనా "జయ" అని చెప్పండి.';
    case 'kn-IN': return 'ಯಾವುದೇ ಕ್ಷಣವನ್ನು ಉಳಿಸಲು ಯಾವಾಗ ಬೇಕಾದರೂ "ಜಯಾ" ಎಂದು ಹೇಳಿ.';
    case 'ml-IN': return 'ഏത് നിമിഷവും സൂക്ഷിക്കാൻ എപ്പോൾ വേണമെങ്കിലും "ജയ" എന്ന് പറയൂ.';
    case 'mr-IN': return 'कोणताही क्षण जपण्यासाठी कधीही "जया" म्हणा.';
    case 'gu-IN': return 'કોઈપણ પળ સાચવવા માટે ગમે ત્યારે "જયા" કહો.';
    case 'pa-IN': return 'ਕੋਈ ਵੀ ਪਲ ਸਾਂਭਣ ਲਈ ਕਦੇ ਵੀ "ਜਯਾ" ਕਹੋ।';
    case 'od-IN': return 'ଯେକୌଣସି ମୁହୂର୍ତ୍ତ ସାଇତିବାକୁ ଯେକୌଣସି ସମୟରେ "ଜୟା" କୁହନ୍ତୁ।';
    default: return 'Say "Hey Jaya" anytime to capture a moment.';
  }
}

export function getHandsFreePausedCaption(languageCode?: string): string {
  switch (normalizeLanguageCode(languageCode)) {
    case 'hi-IN': return 'हैंड्स-फ़्री सुनना अभी रोका गया है।';
    case 'bn-IN': return 'হ্যান্ডস-ফ্রি শোনা সাময়িক বন্ধ আছে।';
    case 'ta-IN': return 'ஹேண்ட்ஸ்-ஃப்ரீ கேட்பது நிறுத்தப்பட்டது.';
    case 'te-IN': return 'హ్యాండ్స్-ఫ్రీ వినడం నిలిపివేయబడింది.';
    case 'kn-IN': return 'ಹ್ಯಾಂಡ್ಸ್-ಫ್ರೀ ಆಲಿಸುವಿಕೆ ವಿರಾಮದಲ್ಲಿದೆ.';
    case 'ml-IN': return 'ഹാൻഡ്സ്-ഫ്രീ കേൾക്കൽ താൽക്കാലികമായി നിർത്തി.';
    case 'mr-IN': return 'हँड्स-फ्री ऐकणे थांबवले आहे.';
    case 'gu-IN': return 'હેન્ડ્સ-ફ્રી સાંભળવાનું થોભાવ્યું છે.';
    case 'pa-IN': return 'ਹੈਂਡਸ-ਫ੍ਰੀ ਸੁਣਨਾ ਰੋਕਿਆ ਗਿਆ ਹੈ।';
    case 'od-IN': return 'ହ୍ୟାଣ୍ଡସ୍-ଫ୍ରି ଶୁଣିବା ବିରତି ଦିଆଯାଇଛି।';
    default: return 'Hands-free listening paused.';
  }
}

export function getListeningCaption(languageCode?: string): string {
  switch (normalizeLanguageCode(languageCode)) {
    case 'hi-IN': return 'सुन रही हूँ...';
    case 'bn-IN': return 'শুনছি...';
    case 'ta-IN': return 'கேட்கிறேன்...';
    case 'te-IN': return 'వింటున్నాను...';
    case 'kn-IN': return 'ಕೇಳುತ್ತಿದ್ದೇನೆ...';
    case 'ml-IN': return 'കേൾക്കുന്നു...';
    case 'mr-IN': return 'ऐकत आहे...';
    case 'gu-IN': return 'સાંભળી રહી છું...';
    case 'pa-IN': return 'ਸੁਣ ਰਹੀ ਹਾਂ...';
    case 'od-IN': return 'ଶୁଣୁଛି...';
    default: return 'Listening...';
  }
}

export function getTranscribingCaption(languageCode?: string): string {
  switch (normalizeLanguageCode(languageCode)) {
    case 'hi-IN': return 'आपका नोट लिख रही हूँ...';
    case 'bn-IN': return 'আপনার নোট লেখা হচ্ছে...';
    case 'ta-IN': return 'உங்கள் குறிப்பைப் பதிவு செய்கிறேன்...';
    case 'te-IN': return 'మీ నోట్‌ను రాస్తున్నాను...';
    case 'kn-IN': return 'ನಿಮ್ಮ ಟಿಪ್ಪಣಿಯನ್ನು ಬರೆಯುತ್ತಿದ್ದೇನೆ...';
    case 'ml-IN': return 'നിങ്ങളുടെ കുറിപ്പ് തയ്യാറാക്കുന്നു...';
    case 'mr-IN': return 'तुमची नोंद लिहीत आहे...';
    case 'gu-IN': return 'તમારી નોંધ લખી રહી છું...';
    case 'pa-IN': return 'ਤੁਹਾਡਾ ਨੋਟ ਲਿਖ ਰਹੀ ਹਾਂ...';
    case 'od-IN': return 'ଆପଣଙ୍କ ନୋଟ୍ ଲେଖୁଛି...';
    default: return 'Transcribing your note...';
  }
}

export function getGoodbyeCaption(languageCode?: string): string {
  switch (normalizeLanguageCode(languageCode)) {
    case 'hi-IN': return 'आपका स्वागत है! जब भी बात करनी हो, बस जया कहें।';
    case 'bn-IN': return 'স্বাগতম! আবার কথা বলতে চাইলে জয়া বলুন।';
    case 'ta-IN': return 'மகிழ்ச்சி! மீண்டும் பேச விரும்பும்போது ஜெயா என்று சொல்லுங்கள்.';
    case 'te-IN': return 'ధన్యవాదాలు! మళ్ళీ మాట్లాడాలంటే జయ అని చెప్పండి.';
    case 'kn-IN': return 'ಧನ್ಯವಾದಗಳು! ಮತ್ತೆ ಮಾತನಾಡಬೇಕಾದಾಗ ಜಯಾ ಎಂದು ಹೇಳಿ.';
    case 'ml-IN': return 'സന്തോഷം! വീണ്ടും സംസാരിക്കാൻ ജയ എന്ന് വിളിക്കൂ.';
    case 'mr-IN': return 'आभार! पुन्हा बोलायचे तेव्हा जया म्हणा.';
    case 'gu-IN': return 'આભાર! ફરી વાત કરવી હોય ત્યારે જયા કહેજો.';
    case 'pa-IN': return 'ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ! ਜਦੋਂ ਵੀ ਗੱਲ ਕਰਨੀ ਹੋਵੇ, ਜਯਾ ਕਹੋ।';
    case 'od-IN': return 'ଧନ୍ୟବାଦ! ପୁଣି କଥା ହେବାକୁ ଚାହିଁଲେ ଜୟା କୁହନ୍ତୁ।';
    default: return "You're very welcome! Say Hey Jaya whenever you want to chat again.";
  }
}

export function getMicMissedCaption(languageCode?: string): string {
  switch (normalizeLanguageCode(languageCode)) {
    case 'hi-IN': return 'स्पष्ट सुनाई नहीं दिया। माइक दबाएँ या नीचे लिखें।';
    case 'bn-IN': return 'পরিষ্কার শুনতে পাইনি। মাইকে ট্যাপ করুন বা নিচে লিখুন।';
    case 'ta-IN': return 'தெளிவாகக் கேட்கவில்லை. மைக்கைத் தட்டவும் அல்லது கீழே தட்டச்சு செய்யவும்.';
    case 'te-IN': return 'స్పష్టంగా వినిపించలేదు. మైక్‌ను ట్యాప్ చేయండి లేదా క్రింద టైప్ చేయండి.';
    case 'kn-IN': return 'ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮೈಕ್ ಟ್ಯಾಪ್ ಮಾಡಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.';
    case 'ml-IN': return 'വ്യക്തമായി കേട്ടില്ല. മൈക്ക് ടാപ്പ് ചെയ്യുക അല്ലെങ്കിൽ താഴെ ടൈപ്പ് ചെയ്യുക.';
    case 'mr-IN': return 'स्पष्ट ऐकू आले नाही. माइक दाबा किंवा खाली लिहा.';
    case 'gu-IN': return 'સ્પષ્ટ સંભળાયું નહીં. માઇક દબાવો અથવા નીચે લખો.';
    case 'pa-IN': return 'ਸਾਫ਼ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤਾ। ਮਾਈਕ ਦਬਾਓ ਜਾਂ ਹੇਠਾਂ ਲਿਖੋ।';
    case 'od-IN': return 'ସ୍ପଷ୍ଟ ଶୁଣାଗଲା ନାହିଁ। ମାଇକ୍ ଟ୍ୟାପ୍ କରନ୍ତୁ କିମ୍ବା ତଳେ ଲେଖନ୍ତୁ।';
    default: return 'I didn’t hear a note clearly. Tap the mic or type below.';
  }
}

export function getVoiceClipSavedCaption(languageCode?: string): string {
  switch (normalizeLanguageCode(languageCode)) {
    case 'hi-IN': return 'आवाज़ रिकॉर्ड हो गई! सहेजने के लिए "सेव करो" कहें या सेव दबाएँ।';
    case 'bn-IN': return 'ভয়েস ক্লিপ রেকর্ড হয়েছে! সেভ করতে বলুন বা সেভ ট্যাপ করুন।';
    case 'ta-IN': return 'குரல் பதிவு முடிந்தது! சேமிக்க தட்டவும்.';
    case 'te-IN': return 'వాయిస్ క్లిప్ రికార్డ్ అయింది! సేవ్ చేయడానికి ట్యాప్ చేయండి.';
    case 'kn-IN': return 'ಧ್ವನಿ ಕ್ಲಿಪ್ ರೆಕಾರ್ಡ್ ಆಗಿದೆ! ಉಳಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ.';
    case 'ml-IN': return 'വോയ്‌സ് ക്ലിപ്പ് റെക്കോർഡ് ചെയ്തു! സേവ് ചെയ്യാൻ ടാപ്പ് ചെയ്യുക.';
    case 'mr-IN': return 'आवाज रेकॉर्ड झाला! जतन करण्यासाठी सेव्ह दाबा.';
    case 'gu-IN': return 'વૉઇસ ક્લિપ રેકોર્ડ થઈ ગઈ! સાચવવા માટે સેવ દબાવો.';
    case 'pa-IN': return 'ਆਵਾਜ਼ ਰਿਕਾਰਡ ਹੋ ਗਈ! ਸਾਂਭਣ ਲਈ ਸੇਵ ਦਬਾਓ।';
    case 'od-IN': return 'ଭଏସ୍ କ୍ଲିପ୍ ରେକର୍ଡ ହୋଇଛି! ସାଇତିବାକୁ ସେଭ୍ ଟ୍ୟାପ୍ କରନ୍ତୁ।';
    default: return 'Voice clip recorded! Say "save it" or tap Save.';
  }
}

export function getRecordingVoiceCaption(languageCode?: string): string {
  switch (normalizeLanguageCode(languageCode)) {
    case 'hi-IN': return 'आवाज़ की याद रिकॉर्ड हो रही है… पूरा होने पर रुकें या बंद करें दबाएँ।';
    case 'bn-IN': return 'ভয়েস মেমোরি রেকর্ড হচ্ছে… শেষ হলে থামুন বা স্টপ চাপুন।';
    case 'ta-IN': return 'குரல் நினைவு பதிவாகிறது… முடிந்ததும் நிறுத்தவும்.';
    case 'te-IN': return 'వాయిస్ మెమరీ రికార్డ్ అవుతోంది… పూర్తయ్యాక ఆపండి.';
    case 'kn-IN': return 'ಧ್ವನಿ ನೆನಪು ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ… ಮುಗಿದ ನಂತರ ನಿಲ್ಲಿಸಿ.';
    case 'ml-IN': return 'വോയ്‌സ് മെമ്മറി റെക്കോർഡ് ചെയ്യുന്നു… പൂർത്തിയാകുമ്പോൾ നിർത്തുക.';
    case 'mr-IN': return 'आवाजाची आठवण रेकॉर्ड होत आहे… पूर्ण झाल्यावर थांबा.';
    case 'gu-IN': return 'વૉઇસ મેમરી રેકોર્ડ થઈ રહી છે… પૂર્ણ થાય ત્યારે થોભો.';
    case 'pa-IN': return 'ਆਵਾਜ਼ ਦੀ ਯਾਦ ਰਿਕਾਰਡ ਹੋ ਰਹੀ ਹੈ… ਪੂਰਾ ਹੋਣ ਤੇ ਰੁਕੋ।';
    case 'od-IN': return 'ଭଏସ୍ ସ୍ମୃତି ରେକର୍ଡ ହେଉଛି… ସରିଲେ ବନ୍ଦ କରନ୍ତୁ।';
    default: return 'Recording voice memory… pause or say "stop recording" when done.';
  }
}

export interface JayaLocalizedCopy {
  noActiveDraft: string;
  draftDiscarded: string;
  noSavedEntries: string;
  tellMeMomentFirst: (baby: string) => string;
  savingMemory: (baby: string) => string;
  didNotCatch: (baby: string) => string;
  draftUpdated: string;
  recordingStarted: string;
  recordingWait: (baby: string) => string;
  done: string;
  askFollowUp: (baby: string) => string;
  confirmSaveOrPhoto: (polished: string) => string;
  removingLatest: string;
  noDraftToSave: string;
}

export function getJayaFallbackCopy(languageCode?: string): JayaLocalizedCopy {
  const lang = normalizeLanguageCode(languageCode);
  switch (lang) {
    case 'hi-IN':
      return {
        noActiveDraft: 'अभी कोई ड्राफ़्ट खुला नहीं है।',
        draftDiscarded: 'ड्राफ़्ट हटा दिया गया। कोई नया पल सहेजने के लिए जया कहें।',
        noSavedEntries: 'अभी तक कोई याद सहेजी नहीं गई है।',
        tellMeMomentFirst: (baby) => `बताइए ${baby} ने अभी क्या किया, मैं उसे लिख दूँगी।`,
        savingMemory: (baby) => `जी हाँ, ${baby} के पासपोर्ट में यह याद सहेज रही हूँ।`,
        didNotCatch: (baby) => `मैं ठीक से सुन नहीं पाई। ${baby} अभी क्या कर रहा है?`,
        draftUpdated: 'ड्राफ़्ट अपडेट हो गया है। क्या आप फ़ोटो जोड़ना चाहेंगे या सेव करें?',
        recordingStarted: 'आवाज़ की रिकॉर्डिंग शुरू हो रही है।',
        recordingWait: (baby) => `${baby} के लिए आवाज़ की याद रिकॉर्ड कर रही हूँ। पूरा होने पर रोकें।`,
        done: 'हो गया।',
        askFollowUp: (baby) => `बहुत प्यारा पल! क्या आप ${baby} के इस पल के बारे में एक छोटी बात और बताएँगे?`,
        confirmSaveOrPhoto: (polished) => `लिख लिया: "${polished}" क्या इसमें फ़ोटो जोड़ना है या अभी सेव करें?`,
        removingLatest: 'इस डिवाइस से आपकी सबसे नई सहेजी गई याद हटा रही हूँ।',
        noDraftToSave: 'अभी सहेजने के लिए कोई ड्राफ़्ट नहीं है। पहले कोई पल बताइए।',
      };
    case 'bn-IN':
      return {
        noActiveDraft: 'এখন কোনো খসড়া খোলা নেই।',
        draftDiscarded: 'খসড়া মুছে ফেলা হয়েছে। নতুন মুহূর্ত লিখতে জয়া বলুন।',
        noSavedEntries: 'এখনো কোনো স্মৃতি সেভ করা হয়নি।',
        tellMeMomentFirst: (baby) => `${baby} এখন কী করল বলুন, আমি লিখে রাখছি।`,
        savingMemory: (baby) => `ঠিক আছে, ${baby}-এর পাসপোর্টে স্মৃতিটা সেভ করছি।`,
        didNotCatch: (baby) => `ভালো শুনতে পাইনি। ${baby} কী করছে?`,
        draftUpdated: 'খসড়া আপডেট হয়েছে। ছবি যোগ করবেন নাকি সেভ করব?',
        recordingStarted: 'ভয়েস রেকর্ডিং শুরু হচ্ছে।',
        recordingWait: (baby) => `${baby}-এর জন্য ভয়েস স্মৃতি রেকর্ড করছি।`,
        done: 'হয়ে গেছে।',
        askFollowUp: (baby) => `খুব সুন্দর! ${baby}-এর এই মুহূর্তটি সম্পর্কে আরেকটু বলবেন কি?`,
        confirmSaveOrPhoto: (polished) => `লিখেছি: "${polished}" ছবি যোগ করবেন নাকি সেভ করব?`,
        removingLatest: 'আপনার সর্বশেষ সেভ করা স্মৃতি মুছে ফেলছি।',
        noDraftToSave: 'সেভ করার মতো কোনো খসড়া নেই। আগে একটি মুহূর্ত বলুন।',
      };
    case 'ta-IN':
      return {
        noActiveDraft: 'தற்போது எந்த வரைவும் இல்லை.',
        draftDiscarded: 'வரைவு நீக்கப்பட்டது. புதிய நினைவைப் பதிய ஜெயா என்று சொல்லுங்கள்.',
        noSavedEntries: 'இதுவரை எந்த நினைவுகளும் சேமிக்கப்படவில்லை.',
        tellMeMomentFirst: (baby) => `${baby} இப்போது என்ன செய்தார் என்று சொல்லுங்கள், நான் எழுதுகிறேன்.`,
        savingMemory: (baby) => `சரி, ${baby}-யின் பாஸ்போர்ட்டில் சேமிக்கிறேன்.`,
        didNotCatch: (baby) => `சரியாகக் கேட்கவில்லை. ${baby} என்ன செய்கிறார்?`,
        draftUpdated: 'வரைவு புதுப்பிக்கப்பட்டது. புகைப்படம் சேர்க்கவா அல்லது சேமிக்கவா?',
        recordingStarted: 'குரல் பதிவு தொடங்குகிறது.',
        recordingWait: (baby) => `${baby}-க்காக குரல் நினைவைப் பதிவு செய்கிறேன்.`,
        done: 'முடிந்தது.',
        askFollowUp: (baby) => `அழகான தருணம்! ${baby} செய்ததைப் பற்றி இன்னும் ஒரு சிறிய விவரம் சொல்ல முடியுமா?`,
        confirmSaveOrPhoto: (polished) => `எழுதிவிட்டேன்: "${polished}" புகைப்படம் சேர்க்கவா அல்லது சேமிக்கவா?`,
        removingLatest: 'கடைசியாகச் சேமித்த பதிவை நீக்குகிறேன்.',
        noDraftToSave: 'சேமிக்க வரைவு எதுவும் இல்லை. முதலில் ஒரு தருணத்தைச் சொல்லுங்கள்.',
      };
    case 'te-IN':
      return {
        noActiveDraft: 'ప్రస్తుతం ఏ డ్రాఫ్ట్ లేదు.',
        draftDiscarded: 'డ్రాఫ్ట్ తీసివేయబడింది. మరో జ్ఞాపకాన్ని సేవ్ చేయడానికి జయ అని చెప్పండి.',
        noSavedEntries: 'ఇంకా ఏ జ్ఞాపకాలు సేవ్ కాలేదు.',
        tellMeMomentFirst: (baby) => `${baby} ఏం చేశారో చెప్పండి, నేను రాసి పెడతాను.`,
        savingMemory: (baby) => `సరే, ${baby} పాస్‌పోర్ట్‌లో దీన్ని సేవ్ చేస్తున్నాను.`,
        didNotCatch: (baby) => `సరిగ్గా వినిపించలేదు. ${baby} ఏం చేస్తున్నారు?`,
        draftUpdated: 'డ్రాఫ్ట్ అప్‌డేట్ అయింది. ఫోటో జతచేయమంటారా లేదా సేవ్ చేయమంటారా?',
        recordingStarted: 'వాయిస్ రికార్డింగ్ ప్రారంభమవుతోంది.',
        recordingWait: (baby) => `${baby} కోసం వాయిస్ మెమరీ రికార్డ్ చేస్తున్నాను.`,
        done: 'పూర్తయింది.',
        askFollowUp: (baby) => `చాలా బాగుంది! ${baby} గురించి ఇంకొంచెం వివరం చెప్తారా?`,
        confirmSaveOrPhoto: (polished) => `రాశాను: "${polished}" ఫోటో జతచేయమంటారా లేదా సేవ్ చేయమంటారా?`,
        removingLatest: 'చివరిగా సేవ్ చేసిన జ్ఞాపకాన్ని తొలగిస్తున్నాను.',
        noDraftToSave: 'సేవ్ చేయడానికి డ్రాఫ్ట్ లేదు. ముందుగా ఒక క్షణాన్ని చెప్పండి.',
      };
    case 'kn-IN':
      return {
        noActiveDraft: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಡ್ರಾಫ್ಟ್ ಇಲ್ಲ.',
        draftDiscarded: 'ಡ್ರಾಫ್ಟ್ ಅಳಿಸಲಾಗಿದೆ. ಮತ್ತೊಂದು ನೆನಪನ್ನು ಉಳಿಸಲು ಜಯಾ ಎಂದು ಹೇಳಿ.',
        noSavedEntries: 'ಇನ್ನೂ ಯಾವುದೇ ನೆನಪುಗಳನ್ನು ಉಳಿಸಿಲ್ಲ.',
        tellMeMomentFirst: (baby) => `${baby} ಈಗ ಏನು ಮಾಡಿದರು ಎಂದು ಹೇಳಿ, ನಾನು ಬರೆದಿಡುತ್ತೇನೆ.`,
        savingMemory: (baby) => `ಸರಿ, ${baby} ಅವರ ಪಾಸ್‌ಪೋರ್ಟ್‌ನಲ್ಲಿ ಇದನ್ನು ಉಳಿಸುತ್ತಿದ್ದೇನೆ.`,
        didNotCatch: (baby) => `ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ${baby} ಏನು ಮಾಡುತ್ತಿದ್ದಾರೆ?`,
        draftUpdated: 'ಡ್ರಾಫ್ಟ್ ನವೀಕರಿಸಲಾಗಿದೆ. ಫೋಟೋ ಸೇರಿಸಬೇಕೆ ಅಥವಾ ಉಳಿಸಬೇಕೆ?',
        recordingStarted: 'ಧ್ವನಿ ರೆಕಾರ್ಡಿಂಗ್ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ.',
        recordingWait: (baby) => `${baby} ಗಾಗಿ ಧ್ವನಿ ನೆನಪನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡುತ್ತಿದ್ದೇನೆ.`,
        done: 'ಮುಗಿಯಿತು.',
        askFollowUp: (baby) => `ಸುಂದರ ಕ್ಷಣ! ${baby} ಬಗ್ಗೆ ಇನ್ನೊಂದು ಚಿಕ್ಕ ವಿವರ ಹೇಳುತ್ತೀರಾ?`,
        confirmSaveOrPhoto: (polished) => `ಬರೆದಿದ್ದೇನೆ: "${polished}" ಫೋಟೋ ಸೇರಿಸಬೇಕೆ ಅಥವಾ ಈಗಲೇ ಉಳಿಸಬೇಕೆ?`,
        removingLatest: 'ನಿಮ್ಮ ಇತ್ತೀಚಿನ ನೆನಪನ್ನು ತೆಗೆದುಹಾಕಲಾಗುತ್ತಿದೆ.',
        noDraftToSave: 'ಉಳಿಸಲು ಯಾವುದೇ ಡ್ರಾಫ್ಟ್ ಇಲ್ಲ. ಮೊದಲು ಒಂದು ಕ್ಷಣವನ್ನು ಹೇಳಿ.',
      };
    case 'ml-IN':
      return {
        noActiveDraft: 'ഇപ്പോൾ സജീവമായ ഡ്രാഫ്റ്റൊന്നുമില്ല.',
        draftDiscarded: 'ഡ്രാഫ്റ്റ് ഒഴിവാക്കി. മറ്റൊരു ഓർമ്മയ്ക്കായി ജയ എന്ന് വിളിക്കൂ.',
        noSavedEntries: 'ഇതുവരെ ഓർമ്മകളൊന്നും സേവ് ചെയ്തിട്ടില്ല.',
        tellMeMomentFirst: (baby) => `${baby} ഇപ്പോൾ എന്താണ് ചെയ്തതെന്ന് പറയൂ, ഞാൻ കുറിച്ചുവെയ്ക്കാം.`,
        savingMemory: (baby) => `ശരി, ${baby}-യുടെ പാസ്‌പോർട്ടിലേക്ക് ഇത് സേവ് ചെയ്യുന്നു.`,
        didNotCatch: (baby) => `വ്യക്തമായി കേട്ടില്ല. ${baby} എന്താണ് ചെയ്യുന്നത്?`,
        draftUpdated: 'ഡ്രാഫ്റ്റ് പുതുക്കി. ഫോട്ടോ ചേർക്കണോ അതോ സേവ് ചെയ്യണോ?',
        recordingStarted: 'വോയ്‌സ് റെക്കോർഡിംഗ് തുടങ്ങുന്നു.',
        recordingWait: (baby) => `${baby}-യ്ക്കായി വോയ്‌സ് മെമ്മറി റെക്കോർഡ് ചെയ്യുന്നു.`,
        done: 'പൂർത്തിയായി.',
        askFollowUp: (baby) => `മനോഹരമായ നിമിഷം! ${baby}-യെക്കുറിച്ച് ഒരു ചെറിയ കാര്യം കൂടി പറയാമോ?`,
        confirmSaveOrPhoto: (polished) => `കുറിച്ചു: "${polished}" ഫോട്ടോ ചേർക്കണോ അതോ സേവ് ചെയ്യണോ?`,
        removingLatest: 'ഏറ്റവും പുതിയതായി സേവ് ചെയ്ത ഓർമ്മ നീക്കം ചെയ്യുന്നു.',
        noDraftToSave: 'സേവ് ചെയ്യാൻ ഡ്രാഫ്റ്റൊന്നുമില്ല. ആദ്യം ഒരു നിമിഷം പറയൂ.',
      };
    case 'mr-IN':
      return {
        noActiveDraft: 'सध्या कोणताही मसुदा तयार नाही.',
        draftDiscarded: 'मसुदा रद्द केला आहे. नवीन आठवण जपण्यासाठी जया म्हणा.',
        noSavedEntries: 'अजून कोणतीही आठवण जतन केलेली नाही.',
        tellMeMomentFirst: (baby) => `${baby} ने आत्ता काय केले ते सांगा, मी नोंद करून ठेवते.`,
        savingMemory: (baby) => `नक्कीच, ${baby} च्या पासपोर्टमध्ये ही आठवण जतन करत आहे.`,
        didNotCatch: (baby) => `नीट ऐकू आले नाही. ${baby} आत्ता काय करत आहे?`,
        draftUpdated: 'मसुदा अद्यतनित केला आहे. फोटो जोडायचा की सेव्ह करू?',
        recordingStarted: 'आवाज रेकॉर्डिंग सुरू होत आहे.',
        recordingWait: (baby) => `${baby} साठी आवाजाची आठवण रेकॉर्ड करत आहे.`,
        done: 'पूर्ण झाले.',
        askFollowUp: (baby) => `खूप गोड क्षण! ${baby} च्या या क्षणाबद्दल आणखी एक छोटी माहिती सांगाल का?`,
        confirmSaveOrPhoto: (polished) => `लिहिले: "${polished}" फोटो जोडायचा की सेव्ह करू?`,
        removingLatest: 'शेवटी जतन केलेली आठवण काढून टाकत आहे.',
        noDraftToSave: 'सेव्ह करण्यासाठी कोणताही मसुदा नाही. आधी एक क्षण सांगा.',
      };
    case 'gu-IN':
      return {
        noActiveDraft: 'હાલ કોઈ ડ્રાફ્ટ ખુલ્લો નથી.',
        draftDiscarded: 'ડ્રાફ્ટ રદ કર્યો છે. નવી યાદ સાચવવા જયા કહો.',
        noSavedEntries: 'હજુ સુધી કોઈ યાદ સાચવી નથી.',
        tellMeMomentFirst: (baby) => `${baby} એ હમણાં શું કર્યું તે કહો, હું લખી લઉં છું.`,
        savingMemory: (baby) => `ઠીક છે, ${baby} ના પાસપોર્ટમાં આ યાદ સાચવી રહી છું.`,
        didNotCatch: (baby) => `બરાબર સંભળાયું નહીં. ${baby} શું કરી રહ્યું છે?`,
        draftUpdated: 'ડ્રાફ્ટ અપડેટ થયો છે. ફોટો ઉમેરવો છે કે સેવ કરું?',
        recordingStarted: 'વૉઇસ રેકોર્ડિંગ શરૂ થઈ રહ્યું છે.',
        recordingWait: (baby) => `${baby} માટે વૉઇસ યાદ રેકોર્ડ કરી રહી છું.`,
        done: 'થઈ ગયું.',
        askFollowUp: (baby) => `ખૂબ સુંદર પળ! ${baby} વિશે બીજી એક નાની વિગત કહેશો?`,
        confirmSaveOrPhoto: (polished) => `લખ્યું: "${polished}" ફોટો ઉમેરવો છે કે હમણાં સેવ કરું?`,
        removingLatest: 'તમારી છેલ્લી સાચવેલી યાદ દૂર કરી રહી છું.',
        noDraftToSave: 'સાચવવા માટે કોઈ ડ્રાફ્ટ નથી. પહેલાં એક પળ કહો.',
      };
    case 'pa-IN':
      return {
        noActiveDraft: 'ਇਸ ਵੇਲੇ ਕੋਈ ਡਰਾਫਟ ਨਹੀਂ ਹੈ।',
        draftDiscarded: 'ਡਰਾਫਟ ਹਟਾ ਦਿੱਤਾ ਗਿਆ ਹੈ। ਨਵੀਂ ਯਾਦ ਲਈ ਜਯਾ ਕਹੋ।',
        noSavedEntries: 'ਹਾਲੇ ਤੱਕ ਕੋਈ ਯਾਦ ਸਾਂਭੀ ਨਹੀਂ ਗਈ।',
        tellMeMomentFirst: (baby) => `${baby} ਨੇ ਹੁਣੇ ਕੀ ਕੀਤਾ ਦੱਸੋ, ਮੈਂ ਲਿਖ ਲਵਾਂਗੀ।`,
        savingMemory: (baby) => `ਠੀਕ ਹੈ, ${baby} ਦੇ ਪਾਸਪੋਰਟ ਵਿੱਚ ਇਹ ਯਾਦ ਸਾਂਭ ਰਹੀ ਹਾਂ।`,
        didNotCatch: (baby) => `ਸਹੀ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤਾ। ${baby} ਕੀ ਕਰ ਰਿਹਾ ਹੈ?`,
        draftUpdated: 'ਡਰਾਫਟ ਅੱਪਡੇਟ ਹੋ ਗਿਆ ਹੈ। ਫੋਟੋ ਜੋੜਨੀ ਹੈ ਜਾਂ ਸੇਵ ਕਰਾਂ?',
        recordingStarted: 'ਆਵਾਜ਼ ਰਿਕਾਰਡਿੰਗ ਸ਼ੁਰੂ ਹੋ ਰਹੀ ਹੈ।',
        recordingWait: (baby) => `${baby} ਲਈ ਆਵਾਜ਼ ਦੀ ਯਾਦ ਰਿਕਾਰਡ ਕਰ ਰਹੀ ਹਾਂ।`,
        done: 'ਹੋ ਗਿਆ।',
        askFollowUp: (baby) => `ਬਹੁਤ ਪਿਆਰਾ ਪਲ! ਕੀ ${baby} ਬਾਰੇ ਇੱਕ ਹੋਰ ਛੋਟੀ ਗੱਲ ਦੱਸੋਗੇ?`,
        confirmSaveOrPhoto: (polished) => `ਲਿਖ ਲਿਆ: "${polished}" ਫੋਟੋ ਜੋੜਨੀ ਹੈ ਜਾਂ ਹੁਣੇ ਸੇਵ ਕਰਾਂ?`,
        removingLatest: 'ਤੁਹਾਡੀ ਆਖਰੀ ਸਾਂਭੀ ਯਾਦ ਹਟਾ ਰਹੀ ਹਾਂ।',
        noDraftToSave: 'ਸੇਵ ਕਰਨ ਲਈ ਕੋਈ ਡਰਾਫਟ ਨਹੀਂ ਹੈ। ਪਹਿਲਾਂ ਕੋਈ ਪਲ ਦੱਸੋ।',
      };
    case 'od-IN':
      return {
        noActiveDraft: 'ବର୍ତ୍ତମାନ କୌଣସି ଡ୍ରାଫ୍ଟ ନାହିଁ।',
        draftDiscarded: 'ଡ୍ରାଫ୍ଟ ବାତିଲ୍ ହେଲା। ନୂଆ ସ୍ମୃତି ପାଇଁ ଜୟା କୁହନ୍ତୁ।',
        noSavedEntries: 'ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ସ୍ମୃତି ସାଇତା ଯାଇନାହିଁ।',
        tellMeMomentFirst: (baby) => `${baby} ଏବେ କଣ କଲା କୁହନ୍ତୁ, ମୁଁ ଲେଖି ରଖିବି।`,
        savingMemory: (baby) => `ଠିକ୍ ଅଛି, ${baby} ର ପାସପୋର୍ଟରେ ଏହା ସାଇତି ରଖୁଛି।`,
        didNotCatch: (baby) => `ଭଲ ଭାବେ ଶୁଣାଗଲା ନାହିଁ। ${baby} କଣ କରୁଛି?`,
        draftUpdated: 'ଡ୍ରାଫ୍ଟ ଅପଡେଟ୍ ହୋଇଛି। ଫଟୋ ଯୋଡ଼ିବେ କି ସେଭ୍ କରିବି?',
        recordingStarted: 'ଭଏସ୍ ରେକର୍ଡିଂ ଆରମ୍ଭ ହେଉଛି।',
        recordingWait: (baby) => `${baby} ପାଇଁ ଭଏସ୍ ସ୍ମୃତି ରେକର୍ଡ କରୁଛି।`,
        done: 'ସମ୍ପୂର୍ଣ୍ଣ ହେଲା।',
        askFollowUp: (baby) => `ବହୁତ ସୁନ୍ଦର ମୁହୂର୍ତ୍ତ! ${baby} ବିଷୟରେ ଆଉ ଟିକେ କହିବେ କି?`,
        confirmSaveOrPhoto: (polished) => `ଲେଖିଲି: "${polished}" ଫଟୋ ଯୋଡ଼ିବେ କି ସେଭ୍ କରିବି?`,
        removingLatest: 'ଆପଣଙ୍କ ଶେଷ ସାଇତା ସ୍ମୃତି ହଟାଉଛି।',
        noDraftToSave: 'ସେଭ୍ କରିବାକୁ କୌଣସି ଡ୍ରାଫ୍ଟ ନାହିଁ। ପ୍ରଥମେ ଏକ ମୁହୂର୍ତ୍ତ କୁହନ୍ତୁ।',
      };
    default:
      return {
        noActiveDraft: 'There is no active draft right now.',
        draftDiscarded: 'Draft discarded. Say Hey Jaya whenever you want to capture another moment.',
        noSavedEntries: 'You have not saved any memories yet.',
        tellMeMomentFirst: (baby) => `Tell me what ${baby} just did, and I'll draft the entry for you.`,
        savingMemory: (baby) => `Got it, saving your memory into ${baby}'s passport now.`,
        didNotCatch: (baby) => `I didn't catch that. What is ${baby} doing?`,
        draftUpdated: 'Got it, I updated your draft. Would you like to add a photo or save it?',
        recordingStarted: 'Starting your voice memory recording now.',
        recordingWait: (baby) => `Starting your voice memory recording for ${baby} now. Say "stop recording" when you're done.`,
        done: 'Done.',
        askFollowUp: (baby) => `Sweet moment! Can you share one tiny detail, like when it happened or what ${baby} did?`,
        confirmSaveOrPhoto: (polished) => `Got it. I'll write: "${polished}" Would you like to add a photo, or save it now?`,
        removingLatest: 'Removing your most recent saved entry from this device.',
        noDraftToSave: 'There is no active draft to save yet. Tell me a moment first.',
      };
  }
}

export function getPassportRecapText(
  languageCode: string | undefined,
  params: {
    selectedYear: number;
    childName: string;
    totalEntries: number;
    distinctDaysCount: number;
    unlockedMilestonesCount: number;
    eruptedTeethCount: number;
  },
): string {
  const lang = normalizeLanguageCode(languageCode);
  const {
    selectedYear,
    childName,
    totalEntries,
    distinctDaysCount,
    unlockedMilestonesCount,
    eruptedTeethCount,
  } = params;

  if (totalEntries <= 0) {
    switch (lang) {
      case 'hi-IN':
        return `${childName} का ${selectedYear} का पासपोर्ट तैयार है। पहली कहानी या आवाज़ की याद सहेजने के लिए कैप्चर खोलें।`;
      case 'bn-IN':
        return `${childName}-এর ${selectedYear} সালের পাসপোর্ট প্রস্তুত। প্রথম গল্প বা ভয়েস স্মৃতি সেভ করতে ক্যাপচার খুলুন।`;
      case 'ta-IN':
        return `${childName}-யின் ${selectedYear} பாஸ்போர்ட் தயார். முதல் நினைவைச் சேமிக்க கேப்சரைத் திறக்கவும்.`;
      case 'te-IN':
        return `${childName} యొక్క ${selectedYear} పాస్‌పోర్ట్ సిద్ధంగా ఉంది. మొదటి జ్ఞాపకాన్ని సేవ్ చేయడానికి క్యాప్చర్ తెరవండి.`;
      case 'kn-IN':
        return `${childName} ಅವರ ${selectedYear} ಪಾಸ್‌ಪೋರ್ಟ್ ಸಿದ್ಧವಾಗಿದೆ. ಮೊದಲ ನೆನಪನ್ನು ಉಳಿಸಲು ಕ್ಯಾಪ್ಚರ್ ತೆರೆಯಿರಿ.`;
      case 'ml-IN':
        return `${childName}-യുടെ ${selectedYear} പാസ്‌പോർട്ട് തയ്യാറാണ്. ആദ്യ ഓർമ്മ സൂക്ഷിക്കാൻ ക്യാപ്‌ചർ തുറക്കൂ.`;
      case 'mr-IN':
        return `${childName} चा ${selectedYear} चा पासपोर्ट तयार आहे. पहिली आठवण जपण्यासाठी कॅप्चर उघडा.`;
      case 'gu-IN':
        return `${childName} નો ${selectedYear} નો પાસપોર્ટ તૈયાર છે. પહેલી યાદ સાચવવા કેપ્ચર ખોલો.`;
      case 'pa-IN':
        return `${childName} ਦਾ ${selectedYear} ਦਾ ਪਾਸਪੋਰਟ ਤਿਆਰ ਹੈ। ਪਹਿਲੀ ਯਾਦ ਸਾਂਭਣ ਲਈ ਕੈਪਚਰ ਖੋਲ੍ਹੋ।`;
      case 'od-IN':
        return `${childName} ର ${selectedYear} ପାସପୋର୍ଟ ପ୍ରସ୍ତୁତ। ପ୍ରଥମ ସ୍ମୃତି ସାଇତିବାକୁ କ୍ୟାପଚର୍ ଖୋଲନ୍ତୁ।`;
      default:
        return `${childName}'s ${selectedYear} Passport is ready. Open Capture with Jaya to record your first story or voice keepsake.`;
    }
  }

  switch (lang) {
    case 'hi-IN':
      return `${selectedYear} में ${childName} के परिवार ने ${distinctDaysCount} खास दिनों में ${totalEntries} यादें सहेजीं, ${unlockedMilestonesCount} पड़ाव पूरे किए और ${eruptedTeethCount} दाँत दर्ज किए।`;
    case 'bn-IN':
      return `${selectedYear} সালে ${childName}-এর পরিবার ${distinctDaysCount}টি বিশেষ দিনে ${totalEntries}টি স্মৃতি সঞ্চয় করেছে, ${unlockedMilestonesCount}টি মাইলফলক পূর্ণ করেছে এবং ${eruptedTeethCount}টি দাঁত নথিভুক্ত করেছে।`;
    case 'ta-IN':
      return `${selectedYear} ஆண்டில் ${childName}-யின் குடும்பம் ${distinctDaysCount} சிறப்பான நாட்களில் ${totalEntries} நினைவுகளைச் சேமித்து, ${unlockedMilestonesCount} மைல்கற்களைத் திறந்து, ${eruptedTeethCount} பற்களைப் பதிவு செய்தது.`;
    case 'te-IN':
      return `${selectedYear}లో ${childName} కుటుంబం ${distinctDaysCount} ప్రత్యేక రోజుల్లో ${totalEntries} జ్ఞాపకాలను సేవ్ చేసి, ${unlockedMilestonesCount} మైలురాళ్లను పూర్తి చేసి, ${eruptedTeethCount} పళ్లను నమోదు చేసింది.`;
    case 'kn-IN':
      return `${selectedYear} ರಲ್ಲಿ ${childName} ಕುಟುಂಬವು ${distinctDaysCount} ವಿಶೇಷ ದಿನಗಳಲ್ಲಿ ${totalEntries} ನೆನಪುಗಳನ್ನು ಉಳಿಸಿ, ${unlockedMilestonesCount} ಮೈಲಿಗಲ್ಲುಗಳನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ, ${eruptedTeethCount} ಹಲ್ಲುಗಳನ್ನು ದಾಖಲಿಸಿದೆ.`;
    case 'ml-IN':
      return `${selectedYear}-ൽ ${childName}-യുടെ കുടുംബം ${distinctDaysCount} പ്രത്യേക ദിവസങ്ങളിലായി ${totalEntries} ഓർമ്മകൾ സൂക്ഷിക്കുകയും ${unlockedMilestonesCount} നാഴികക്കല്ലുകൾ പൂർത്തിയാക്കുകയും ${eruptedTeethCount} പല്ലുകൾ രേഖപ്പെടുത്തുകയും ചെയ്തു.`;
    case 'mr-IN':
      return `${selectedYear} मध्ये ${childName} च्या कुटुंबाने ${distinctDaysCount} खास दिवसांत ${totalEntries} आठवणी जपल्या, ${unlockedMilestonesCount} टप्पे पूर्ण केले आणि ${eruptedTeethCount} दात नोंदवले.`;
    case 'gu-IN':
      return `${selectedYear} માં ${childName} ના પરિવારે ${distinctDaysCount} ખાસ દિવસોમાં ${totalEntries} યાદો સાચવી, ${unlockedMilestonesCount} સીમાચિહ્નો પૂર્ણ કર્યા અને ${eruptedTeethCount} દાંત નોંધ્યા.`;
    case 'pa-IN':
      return `${selectedYear} ਵਿੱਚ ${childName} ਦੇ ਪਰਿਵਾਰ ਨੇ ${distinctDaysCount} ਖਾਸ ਦਿਨਾਂ ਵਿੱਚ ${totalEntries} ਯਾਦਾਂ ਸਾਂਭੀਆਂ, ${unlockedMilestonesCount} ਪੜਾਅ ਪੂਰੇ ਕੀਤੇ ਅਤੇ ${eruptedTeethCount} ਦੰਦ ਦਰਜ ਕੀਤੇ।`;
    case 'od-IN':
      return `${selectedYear} ରେ ${childName} ର ପରିବାର ${distinctDaysCount}ଟି ବିଶେଷ ଦିନରେ ${totalEntries}ଟି ସ୍ମୃତି ସାଇତିଛନ୍ତି, ${unlockedMilestonesCount}ଟି ମାଇଲଖୁଣ୍ଟ ପୂରଣ କରିଛନ୍ତି ଏବଂ ${eruptedTeethCount}ଟି ଦାନ୍ତ ଲେଖିଛନ୍ତି।`;
    default:
      return `In ${selectedYear}, ${childName}'s family treasured ${totalEntries} ${
        totalEntries === 1 ? 'memory' : 'memories'
      } across ${distinctDaysCount} special ${
        distinctDaysCount === 1 ? 'day' : 'days'
      }, unlocked ${unlockedMilestonesCount} developmental ${
        unlockedMilestonesCount === 1 ? 'quest' : 'quests'
      }, and logged ${eruptedTeethCount} ${eruptedTeethCount === 1 ? 'tooth' : 'teeth'}.`;
  }
}

export type CaptureAgeStage =
  | 'infant'
  | 'toddler'
  | 'preschool'
  | 'school'
  | 'tween'
  | 'teen'
  | 'young_adult';

export function getCaptureRecommendations(
  languageCode: string | undefined,
  childName: string,
  stage: CaptureAgeStage,
): string[] {
  const lang = normalizeLanguageCode(languageCode);
  const name = childName.trim() || (lang === 'en-IN' ? 'Baby' : 'Baby');
  const childLabel = childName.trim() || 'your little one';

  if (lang === 'hi-IN') {
    const n = childName.trim() || 'बच्चे';
    switch (stage) {
      case 'tween':
        return [
          `अरे जया, ${n} ने आज दोस्तों के साथ कमाल की कहानी सुनाई!`,
          `${n} ने आज स्कूल का बड़ा प्रोजेक्ट पूरा किया`,
          `${n} के दिन की बातचीत की आवाज़ रिकॉर्ड करें`,
          `${n} ने आज एक कठिन पहेली खुद हल की`,
        ];
      case 'school':
        return [
          `अरे जया, ${n} ने आज खुद से पूरी कहानी पढ़ी!`,
          `${n} का आज एक दाँत हिलने लगा`,
          `${n} किसी चीज़ के काम करने का तरीका समझा रहा है — आवाज़ रिकॉर्ड करें`,
          `${n} ने आज बिना सहारे साइकिल चलाई`,
        ];
      case 'preschool':
        return [
          `अरे जया, ${n} ने आज एक मज़ेदार कहानी सुनाई!`,
          `${n} ने आज एक मज़ेदार "क्यों?" सवाल पूछा`,
          `${n} की कविता गाते हुए आवाज़ रिकॉर्ड करें`,
          `${n} ने आज बहुत प्यारा चित्र बनाया`,
        ];
      case 'teen':
        return [
          `अरे जया, ${n} ने आज खाने की मेज़ पर बढ़िया चर्चा शुरू की!`,
          `${n} की अपनी पसंद पर बातचीत की आवाज़ रिकॉर्ड करें`,
          `${n} ने आज अपने व्यक्तिगत प्रोजेक्ट पर मेहनत की`,
        ];
      case 'young_adult':
        return [
          `अरे जया, ${n} ने आज आत्मनिर्भर बनने की दिशा में बड़ा कदम उठाया!`,
          `${n} के साथ दिल से हुई बातचीत की आवाज़ रिकॉर्ड करें`,
          `${n} का कॉलेज या अक्ल दाढ़ से जुड़ा अपडेट लिखें`,
        ];
      case 'toddler':
        return [
          `अरे जया, ${n} ने आज पहली बार "मेरा" कहा!`,
          `${n} ने आज दो शब्दों को मिलाकर बोला`,
          `${n} की प्यारी बातों की आवाज़ रिकॉर्ड करें`,
          `${n} ने आज गुड़िया को खाना खिलाने का खेल खेला`,
        ];
      default:
        return [
          `अरे जया, ${n} ने आज पहली बार अम्मा बोला!`,
          `${n} ने आज मुझे देखकर प्यारी मुस्कान दी`,
          `${n} की खिलखिलाहट की आवाज़ रिकॉर्ड करें`,
          `${n} आज पेट से पीठ के बल पलटा`,
          `${n} ने आज अकेले पहला कदम रखा`,
        ];
    }
  }

  if (lang === 'bn-IN') {
    const n = childName.trim() || 'সোনা';
    switch (stage) {
      case 'tween':
        return [
          `জয়া, ${n} আজ বন্ধুদের সাথে দারুণ একটা গল্প বলেছে!`,
          `${n} আজ স্কুলের বড় প্রজেক্ট শেষ করেছে`,
          `${n}-এর সারাদিনের গল্পের ভয়েস মেমোরি সেভ করো`,
        ];
      case 'school':
        return [
          `জয়া, ${n} আজ নিজে নিজেই পুরো গল্প পড়েছে!`,
          `${n}-এর আজ একটা দুধের দাঁত নড়ছে`,
          `${n}-এর কথার ভয়েস মেমোরি সেভ করো`,
        ];
      case 'preschool':
        return [
          `জয়া, ${n} আজ খুব মজার একটা গল্প বলেছে!`,
          `${n} আজ দারুণ একটা "কেন?" প্রশ্ন করেছে`,
          `${n}-এর ছড়া গাওয়ার ভয়েস মেমোরি সেভ করো`,
        ];
      case 'teen':
      case 'young_adult':
        return [
          `জয়া, ${n} আজ নিজের নতুন শখের কথা বলল!`,
          `${n}-এর সাথে সুন্দর গল্পের ভয়েস মেমোরি সেভ করো`,
        ];
      case 'toddler':
        return [
          `জয়া, ${n} আজ প্রথমবার দুটো শব্দ একসাথে বলেছে!`,
          `${n}-এর আধো আধো কথার ভয়েস মেমোরি সেভ করো`,
          `${n} আজ পুতুল নিয়ে খেলার সময় হাসছিল`,
        ];
      default:
        return [
          `জয়া, ${n} আজ আমার দিকে তাকিয়ে মিষ্টি হাসল!`,
          `${n} আজ প্রথমবার মা বলেছে`,
          `${n}-এর খিলখিল হাসির ভয়েস মেমোরি সেভ করো`,
          `${n} আজ একা একা প্রথম পা ফেলেছে`,
        ];
    }
  }

  if (lang === 'ta-IN') {
    const n = childName.trim() || 'குழந்தை';
    switch (stage) {
      case 'tween':
      case 'school':
        return [
          `ஜெயா, ${n} இன்று தானாகவே ஒரு முழு கதையைப் படித்தார்!`,
          `${n} இன்று பள்ளிப் பணியை சிறப்பாக முடித்தார்`,
          `${n} பேசும் குரல் நினைவைப் பதிவு செய்`,
        ];
      case 'preschool':
        return [
          `ஜெயா, ${n} இன்று ஒரு வேடிக்கையான கதை சொன்னார்!`,
          `${n} இன்று ஒரு சுவாரஸ்யமான கேள்வி கேட்டார்`,
          `${n} பாடும் பாடலின் குரல் நினைவைப் பதிவு செய்`,
        ];
      case 'teen':
      case 'young_adult':
        return [
          `ஜெயா, ${n} இன்று தனது புதிய ஆர்வத்தைப் பற்றிப் பேசினார்!`,
          `${n} உடனான அழகான உரையாடலைக் குரல் நினைவாகச் சேமி`,
        ];
      case 'toddler':
        return [
          `ஜெயா, ${n} இன்று இரண்டு வார்த்தைகளைச் சேர்த்துப் பேசினார்!`,
          `${n} பேசும் மழலைக் குரல் நினைவைப் பதிவு செய்`,
          `${n} இன்று பொம்மையுடன் விளையாடினார்`,
        ];
      default:
        return [
          `ஜெயா, ${n} இன்று என்னைப் பார்த்து அழகாகச் சிரித்தார்!`,
          `${n} இன்று முதல்முறையாக அம்மா என்று சொன்னார்`,
          `${n} சிரிக்கும் குரல் நினைவைப் பதிவு செய்`,
          `${n} இன்று தனியாக முதல் அடி எடுத்து வைத்தார்`,
        ];
    }
  }

  if (lang === 'te-IN') {
    const n = childName.trim() || 'పాప';
    switch (stage) {
      case 'tween':
      case 'school':
        return [
          `జయ, ${n} ఈరోజు స్వయంగా ఒక కథ మొత్తం చదివింది!`,
          `${n} ఈరోజు స్కూల్ ప్రాజెక్ట్ పూర్తి చేసింది`,
          `${n} మాట్లాడే వాయిస్ మెమరీ సేవ్ చేయి`,
        ];
      case 'preschool':
        return [
          `జయ, ${n} ఈరోజు ఒక సరదా కథ చెప్పింది!`,
          `${n} ఈరోజు ఆసక్తికరమైన ప్రశ్న అడిగింది`,
          `${n} పాట పాడుతున్న వాయిస్ మెమరీ సేవ్ చేయి`,
        ];
      case 'teen':
      case 'young_adult':
        return [
          `జయ, ${n} ఈరోజు తన కొత్త ఆలోచనలను పంచుకుంది!`,
          `${n} తో మాట్లాడిన వాయిస్ మెమరీ సేవ్ చేయి`,
        ];
      case 'toddler':
        return [
          `జయ, ${n} ఈరోజు రెండు పదాలు కలిపి మాట్లాడింది!`,
          `${n} ముద్దు ముద్దు మాటల వాయిస్ మెమరీ సేవ్ చేయి`,
          `${n} ఈరోజు బొమ్మలతో ఆడుకుంది`,
        ];
      default:
        return [
          `జయ, ${n} ఈరోజు నన్ను చూసి చక్కగా నవ్వింది!`,
          `${n} ఈరోజు మొదటిసారి అమ్మ అంది`,
          `${n} నవ్వుతున్న వాయిస్ మెమరీ సేవ్ చేయి`,
          `${n} ఈరోజు మొదటిసారి అడుగులు వేసింది`,
        ];
    }
  }

  if (lang === 'kn-IN') {
    const n = childName.trim() || 'ಮಗು';
    switch (stage) {
      case 'tween':
      case 'school':
        return [
          `ಜಯಾ, ${n} ಇಂದು ತಾನಾಗಿಯೇ ಒಂದು ಕಥೆಯನ್ನು ಪೂರ್ತಿ ಓದಿದೆ!`,
          `${n} ಇಂದು ಶಾಲೆಯ ಪ್ರಾಜೆಕ್ಟ್ ಪೂರ್ಣಗೊಳಿಸಿದೆ`,
          `${n} ಮಾತನಾಡುವ ಧ್ವನಿ ನೆನಪನ್ನು ಉಳಿಸಿ`,
        ];
      case 'preschool':
        return [
          `ಜಯಾ, ${n} ಇಂದು ಒಂದು ತಮಾಷೆಯ ಕಥೆ ಹೇಳಿತು!`,
          `${n} ಹಾಡು ಹಾಡುವ ಧ್ವನಿ ನೆನಪನ್ನು ಉಳಿಸಿ`,
        ];
      case 'teen':
      case 'young_adult':
        return [
          `ಜಯಾ, ${n} ಇಂದು ತನ್ನ ಹೊಸ ಆಸಕ್ತಿಯ ಬಗ್ಗೆ ಹಂಚಿಕೊಂಡಿತು!`,
          `${n} ಜೊತೆಗಿನ ಮಾತುಕತೆಯ ಧ್ವನಿ ನೆನಪನ್ನು ಉಳಿಸಿ`,
        ];
      case 'toddler':
        return [
          `ಜಯಾ, ${n} ಇಂದು ಎರಡು ಪದಗಳನ್ನು ಸೇರಿಸಿ ಮಾತನಾಡಿತು!`,
          `${n} ಮುದ್ದು ಮಾತುಗಳ ಧ್ವನಿ ನೆನಪನ್ನು ಉಳಿಸಿ`,
        ];
      default:
        return [
          `ಜಯಾ, ${n} ಇಂದು ನನ್ನನ್ನು ನೋಡಿ ನಕ್ಕಿತು!`,
          `${n} ಇಂದು ಮೊದಲ ಬಾರಿ ಅಮ್ಮ ಎಂದಿತು`,
          `${n} ನಗುವ ಧ್ವನಿ ನೆನಪನ್ನು ಉಳಿಸಿ`,
          `${n} ಇಂದು ಮೊದಲ ಹೆಜ್ಜೆ ಇಟ್ಟಿತು`,
        ];
    }
  }

  if (lang === 'ml-IN') {
    const n = childName.trim() || 'കുഞ്ഞ്';
    switch (stage) {
      case 'tween':
      case 'school':
        return [
          `ജയ, ${n} ഇന്ന് തനിയെ ഒരു കഥ മുഴുവൻ വായിച്ചു!`,
          `${n} സംസാരിക്കുന്ന വോയ്‌സ് മെമ്മറി സേവ് ചെയ്യൂ`,
        ];
      case 'preschool':
        return [
          `ജയ, ${n} ഇന്ന് ഒരു രസകരമായ കഥ പറഞ്ഞു!`,
          `${n} പാട്ട് പാടുന്ന വോയ്‌സ് മെമ്മറി സേവ് ചെയ്യൂ`,
        ];
      case 'teen':
      case 'young_adult':
        return [
          `ജയ, ${n} ഇന്ന് തന്റെ പുതിയ വിശേഷങ്ങൾ പങ്കുവെച്ചു!`,
          `${n}-യുമായുള്ള സംഭാഷണത്തിന്റെ വോയ്‌സ് മെമ്മറി സേവ് ചെയ്യൂ`,
        ];
      case 'toddler':
        return [
          `ജയ, ${n} ഇന്ന് രണ്ട് വാക്കുകൾ ചേർത്ത് സംസാരിച്ചു!`,
          `${n}-യുടെ കൊഞ്ചലുകളുടെ വോയ്‌സ് മെമ്മറി സേവ് ചെയ്യൂ`,
        ];
      default:
        return [
          `ജയ, ${n} ഇന്ന് എന്നെ നോക്കി മനോഹരമായി ചിരിച്ചു!`,
          `${n} ഇന്ന് ആദ്യമായി അമ്മ എന്ന് വിളിച്ചു`,
          `${n} ചിരിക്കുന്ന വോയ്‌സ് മെമ്മറി സേവ് ചെയ്യൂ`,
          `${n} ഇന്ന് ആദ്യ ചുവടുകൾ വെച്ചു`,
        ];
    }
  }

  if (lang === 'mr-IN') {
    const n = childName.trim() || 'बाळ';
    switch (stage) {
      case 'tween':
      case 'school':
        return [
          `जया, ${n} ने आज स्वतःहून संपूर्ण गोष्ट वाचली!`,
          `${n} ने आज शाळेचा प्रकल्प पूर्ण केला`,
          `${n} च्या आवाजाची आठवण रेकॉर्ड करा`,
        ];
      case 'preschool':
        return [
          `जया, ${n} ने आज एक मजेदार गोष्ट सांगितली!`,
          `${n} ने आज एक सुंदर चित्र काढले`,
          `${n} च्या गाण्याची आठवण रेकॉर्ड करा`,
        ];
      case 'teen':
      case 'young_adult':
        return [
          `जया, ${n} ने आज आपल्या आवडीबद्दल छान गप्पा मारल्या!`,
          `${n} सोबतच्या गप्पांची आवाज आठवण जतन करा`,
        ];
      case 'toddler':
        return [
          `जया, ${n} ने आज दोन शब्द जोडून सांगितले!`,
          `${n} च्या गोड बोलण्याची आवाज आठवण रेकॉर्ड करा`,
        ];
      default:
        return [
          `जया, ${n} आज माझ्याकडे पाहून गोड हसले!`,
          `${n} ने आज पहिल्यांदा आई हाक मारली`,
          `${n} च्या हसण्याची आवाज आठवण रेकॉर्ड करा`,
          `${n} ने आज पहिले पाऊल टाकले`,
        ];
    }
  }

  if (lang === 'gu-IN') {
    const n = childName.trim() || 'બાળક';
    switch (stage) {
      case 'tween':
      case 'school':
        return [
          `જયા, ${n} એ આજે જાતે જ આખી વાર્તા વાંચી!`,
          `${n} એ આજે શાળાનો પ્રોજેક્ટ પૂર્ણ કર્યો`,
          `${n} ની વાતચીતની વૉઇસ મેમરી સાચવો`,
        ];
      case 'preschool':
        return [
          `જયા, ${n} એ આજે એક મજેદાર વાર્તા કહી!`,
          `${n} ના ગીત ગાવાની વૉઇસ મેમરી સાચવો`,
        ];
      case 'teen':
      case 'young_adult':
        return [
          `જયા, ${n} એ આજે પોતાના નવા શોખ વિશે વાત કરી!`,
          `${n} સાથેની સુંદર વાતચીત વૉઇસ મેમરીમાં સાચવો`,
        ];
      case 'toddler':
        return [
          `જયા, ${n} એ આજે બે શબ્દો જોડીને બોલ્યા!`,
          `${n} ની મીઠી વાતોની વૉઇસ મેમરી સાચવો`,
        ];
      default:
        return [
          `જયા, ${n} એ આજે મારી સામે જોઈને મીઠું હસ્યું!`,
          `${n} આજે પહેલી વાર મમ્મી બોલ્યું`,
          `${n} ના ખિલખિલાટની વૉઇસ મેમરી સાચવો`,
          `${n} એ આજે પહેલું પગલું ભર્યું`,
        ];
    }
  }

  if (lang === 'pa-IN') {
    const n = childName.trim() || 'ਬੱਚਾ';
    switch (stage) {
      case 'tween':
      case 'school':
        return [
          `ਜਯਾ, ${n} ਨੇ ਅੱਜ ਖੁਦ ਪੂਰੀ ਕਹਾਣੀ ਪੜ੍ਹੀ!`,
          `${n} ਨੇ ਅੱਜ ਸਕੂਲ ਦਾ ਪ੍ਰੋਜੈਕਟ ਪੂਰਾ ਕੀਤਾ`,
          `${n} ਦੀ ਗੱਲਬਾਤ ਦੀ ਆਵਾਜ਼ ਵਾਲੀ ਯਾਦ ਸਾਂਭੋ`,
        ];
      case 'preschool':
        return [
          `ਜਯਾ, ${n} ਨੇ ਅੱਜ ਇੱਕ ਮਜ਼ੇਦਾਰ ਕਹਾਣੀ ਸੁਣਾਈ!`,
          `${n} ਦੇ ਗੀਤ ਗਾਉਣ ਦੀ ਆਵਾਜ਼ ਵਾਲੀ ਯਾਦ ਸਾਂਭੋ`,
        ];
      case 'teen':
      case 'young_adult':
        return [
          `ਜਯਾ, ${n} ਨੇ ਅੱਜ ਆਪਣੇ ਨਵੇਂ ਸ਼ੌਕ ਬਾਰੇ ਗੱਲ ਕੀਤੀ!`,
          `${n} ਨਾਲ ਪਿਆਰੀ ਗੱਲਬਾਤ ਦੀ ਆਵਾਜ਼ ਸਾਂਭੋ`,
        ];
      case 'toddler':
        return [
          `ਜਯਾ, ${n} ਨੇ ਅੱਜ ਦੋ ਸ਼ਬਦ ਜੋੜ ਕੇ ਬੋਲੇ!`,
          `${n} ਦੀਆਂ ਮਿੱਠੀਆਂ ਗੱਲਾਂ ਦੀ ਆਵਾਜ਼ ਸਾਂਭੋ`,
        ];
      default:
        return [
          `ਜਯਾ, ${n} ਨੇ ਅੱਜ ਮੇਰੇ ਵੱਲ ਦੇਖ ਕੇ ਪਿਆਰੀ ਮੁਸਕਾਨ ਦਿੱਤੀ!`,
          `${n} ਨੇ ਅੱਜ ਪਹਿਲੀ ਵਾਰ ਮੰਮਾ ਕਿਹਾ`,
          `${n} ਦੇ ਹੱਸਣ ਦੀ ਆਵਾਜ਼ ਵਾਲੀ ਯਾਦ ਸਾਂਭੋ`,
          `${n} ਨੇ ਅੱਜ ਪਹਿਲਾ ਕਦਮ ਰੱਖਿਆ`,
        ];
    }
  }

  if (lang === 'od-IN') {
    const n = childName.trim() || 'ଶିଶୁ';
    switch (stage) {
      case 'tween':
      case 'school':
        return [
          `ଜୟା, ${n} ଆଜି ନିଜେ ପୂରା ଗପଟି ପଢ଼ିଲା!`,
          `${n} ର କଥାବାର୍ତ୍ତାର ଭଏସ୍ ସ୍ମୃତି ସାଇତି ରଖ`,
        ];
      case 'preschool':
        return [
          `ଜୟା, ${n} ଆଜି ଗୋଟିଏ ମଜାଦାର ଗପ କହିଲା!`,
          `${n} ର ଗୀତ ଗାଇବାର ଭଏସ୍ ସ୍ମୃତି ସାଇତି ରଖ`,
        ];
      case 'teen':
      case 'young_adult':
        return [
          `ଜୟା, ${n} ଆଜି ନିଜର ନୂଆ ଇଚ୍ଛା ବିଷୟରେ କହିଲା!`,
          `${n} ସହ କଥାବାର୍ତ୍ତାର ଭଏସ୍ ସ୍ମୃତି ସାଇତି ରଖ`,
        ];
      case 'toddler':
        return [
          `ଜୟା, ${n} ଆଜି ଦୁଇଟି ଶବ୍ଦ ଯୋଡ଼ି କହିଲା!`,
          `${n} ର ମିଠା କଥାର ଭଏସ୍ ସ୍ମୃତି ସାଇତି ରଖ`,
        ];
      default:
        return [
          `ଜୟା, ${n} ଆଜି ମୋତେ ଦେଖି ସୁନ୍ଦਰ ହସିଲା!`,
          `${n} ଆଜି ପ୍ରଥମ ଥର ମା ଡାକିଲା`,
          `${n} ହସୁଥିବାର ଭଏସ୍ ସ୍ମୃତି ସାଇତି ରଖ`,
          `${n} ଆଜି ପ୍ରଥମ ପାଦ ପକାଇଲା`,
        ];
    }
  }

  // Strictly English (en-IN) — no other language mixed in
  if (stage === 'tween') {
    return [
      `Record in text format: ${name} finished a big school project today!`,
      `Hey Jaya, ${name} told a great story with friends today!`,
      `Save a voice memory of ${childLabel} talking about their day`,
      `${name} had a wobbly premolar / tooth swap update today`,
      `Log a proud team sport or music practice moment for ${childLabel}`,
      `${name} showed real grit solving a tough puzzle solo`,
    ];
  }
  if (stage === 'school') {
    return [
      `Record in text format: ${name} lost a wobbly tooth for the Tooth Fairy!`,
      `Hey Jaya, ${name} read a whole story all by themselves today!`,
      `Save a voice memory of ${childLabel} explaining how something works`,
      `${name} rode a two-wheeler without training wheels today`,
      `Log a board game or creative hobby moment with ${childLabel}`,
    ];
  }
  if (stage === 'preschool') {
    return [
      `Record in text format: ${name} asked a hilarious "why?" question today!`,
      `Hey Jaya, ${name} made up a funny story today!`,
      `Save a voice memory of ${childLabel} singing a rhyme`,
      `${name} invited a friend into pretend play today`,
      `Log a proud drawing or name-writing moment for ${childLabel}`,
    ];
  }
  if (stage === 'teen') {
    return [
      `Record in text format: ${name} sparked a thoughtful dinner-table debate!`,
      `Save a voice memory of ${childLabel} sharing their latest passion`,
      `${name} stayed up late working on a personal project`,
      `Log a milestone of ${childLabel} owning a tough decision`,
    ];
  }
  if (stage === 'young_adult') {
    return [
      `Record in text format: ${name} took a big solo step toward adulthood today!`,
      `Save a voice memory of a heartfelt conversation with ${childLabel}`,
      `${name} had a wisdom teeth or college milestone update`,
    ];
  }
  if (stage === 'toddler') {
    return [
      `Record in text format: ${name} combined two words together today!`,
      `Hey Jaya, ${name} said a brand-new word for the first time today!`,
      `Save a voice memory of ${childLabel} chatting away`,
      `${name} fed a doll during pretend play today`,
      `${name} got a new molar tooth this week`,
    ];
  }
  return [
    `Record in text format: ${name} smiled at me today!`,
    `Hey Jaya, ${name} said their very first word today!`,
    `Save a voice memory of ${childLabel} laughing`,
    `${name} rolled over from tummy to back`,
    `Log a peek-a-boo moment with ${childLabel}`,
    `${name} took their first solo steps today`,
  ];
}
