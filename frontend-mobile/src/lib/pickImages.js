import * as ImagePicker from 'expo-image-picker'
import { notify } from './dialogs'

export async function pickImages(limit = 4) {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!perm.granted) {
    notify('Permission needed', 'Allow photo library access to upload images.')
    return []
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    quality: 0.8,
  })
  return res.canceled ? [] : res.assets.slice(0, limit)
}
