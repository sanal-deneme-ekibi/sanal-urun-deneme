# MediaPipe modelleri

Gözlük ve yüzük denemesinin kullandığı iki model. Buradaysa uygulama internete çıkmadan açılır,
yoksa Google'ın sunucusundan indirilir (sunumda internet sorun çıkarmasın diye buraya koyuyoruz).

| Dosya | Ne için | Nereden |
|---|---|---|
| `face_landmarker.task` | Gözlük: 478 yüz noktası | https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task |
| `hand_landmarker.task` | Yüzük: 21 el noktası | https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task |

İndirmek için (PowerShell, `apps\web` içinde):

```powershell
Invoke-WebRequest https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task -OutFile public\modeller\face_landmarker.task
Invoke-WebRequest https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task -OutFile public\modeller\hand_landmarker.task
```

`.task` dosyaları Git LFS ile saklanır (kökteki `.gitattributes`).
Lisans: Apache 2.0 (MediaPipe model kartları).
