// GLB dosyalarının adresleri. Dosyalar repo kökündeki assets/models içinde (Git LFS).
import avatarKadin from '../../../../assets/models/avatar_kadin.glb?url'
import avatarErkek from '../../../../assets/models/avatar_erkek.glb?url'
import sacKadinDuz from '../../../../assets/models/sac_kadin_duz.glb?url'
import sacKadinKut from '../../../../assets/models/sac_kadin_kut.glb?url'
import sacKadinAtkuyrugu from '../../../../assets/models/sac_kadin_atkuyrugu.glb?url'
import sacKadinOrgu from '../../../../assets/models/sac_kadin_orgu.glb?url'
import sacKadinKivircik from '../../../../assets/models/sac_kadin_kivircik.glb?url'
import sacErkekKisa from '../../../../assets/models/sac_erkek_kisa.glb?url'
import sacErkekKakullu from '../../../../assets/models/sac_erkek_kakullu.glb?url'
import sacErkekYana from '../../../../assets/models/sac_erkek_yana.glb?url'
import sacErkekGeriye from '../../../../assets/models/sac_erkek_geriye.glb?url'
import sacErkekKivircik from '../../../../assets/models/sac_erkek_kivircik.glb?url'
import tisortKadin from '../../../../assets/models/sablon_tisort_kadin.glb?url'
import tisortErkek from '../../../../assets/models/sablon_tisort_erkek.glb?url'
import type { Model } from '../olcu/kalibrasyon'
import type { SAC_STILLERI } from './sac'

export const AVATAR_URL: Record<Model, string> = { kadin: avatarKadin, erkek: avatarErkek }
export const SAC_URL: { [M in Model]: Record<keyof (typeof SAC_STILLERI)[M], string> } = {
  kadin: { duz: sacKadinDuz, kut: sacKadinKut, atkuyrugu: sacKadinAtkuyrugu, orgu: sacKadinOrgu, kivircik: sacKadinKivircik },
  erkek: { kisa: sacErkekKisa, kakullu: sacErkekKakullu, yana: sacErkekYana, geriye: sacErkekGeriye, kivircik: sacErkekKivircik },
}
export const TISORT_URL: Record<Model, string> = { kadin: tisortKadin, erkek: tisortErkek }

// Draco çözücüsü uygulamanın içinden (public/draco) yüklenir; internetten indirilmez.
export const DRACO_YOLU = '/draco/'
