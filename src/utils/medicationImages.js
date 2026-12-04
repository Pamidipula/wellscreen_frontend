import classOral from '../assets/medications/class-oral.jpg'
import classSublingual from '../assets/medications/class-sublingual.jpg'
import classBuccal from '../assets/medications/class-buccal.jpg'
import classRectal from '../assets/medications/class-rectal.jpg'
import classNasogastric from '../assets/medications/class-nasogastric.jpg'
import classIntradermal from '../assets/medications/class-intradermal.jpg'
import classTopical from '../assets/medications/class-topical.jpg'
import classOther from '../assets/medications/class-other.jpg'
import medParacetamol from '../assets/medications/med-paracetamol.jpg'
import medIbuprofen from '../assets/medications/med-ibuprofen.jpg'
import medAmoxicillin from '../assets/medications/med-amoxicillin.jpg'
import medAmlodipine from '../assets/medications/med-amlodipine.jpg'
import medMetformin from '../assets/medications/med-metformin.jpg'
import medCetirizine from '../assets/medications/med-cetirizine.jpg'
import medFallback from '../assets/medications/med-fallback.jpg'

const CLASS_IMAGES = {
  oral: classOral,
  oraldrug: classOral,
  sublingual: classSublingual,
  buccal: classBuccal,
  rectal: classRectal,
  nasogastric: classNasogastric,
  intradermal: classIntradermal,
  topical: classTopical,
  topicalskin: classTopical,
  other: classOther,
}

const MED_IMAGES = [
  ['paracetamol', medParacetamol],
  ['acetaminophen', medParacetamol],
  ['ibuprofen', medIbuprofen],
  ['amoxicillin', medAmoxicillin],
  ['amlodipine', medAmlodipine],
  ['metformin', medMetformin],
  ['cetirizine', medCetirizine],
]

function alnum(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '')
}

function frappeFileUrl(path) {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) return path
  return path.startsWith('/') ? path : `/${path}`
}

export function classImageSrc(name) {
  return CLASS_IMAGES[alnum(name)] || medFallback
}

export function medicationImageSrc(med) {
  const attached = frappeFileUrl(med?.custom_image || med?.image)
  if (attached) return attached
  const hay = `${med?.generic_name || ''} ${med?.name || ''}`.toLowerCase()
  for (const [needle, src] of MED_IMAGES) {
    if (hay.includes(needle)) return src
  }
  return classImageSrc(med?.medication_class)
}

export { medFallback }
