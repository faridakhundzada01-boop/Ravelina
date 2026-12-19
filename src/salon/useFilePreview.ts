import {useEffect,useState} from 'react'

export function useFilePreview(file?:File) {
  const [preview,show]=useState<{file:File,url:string}>()
  useEffect(()=>{
    if(!file)return
    const url=URL.createObjectURL(file)
    show({file,url})
    return ()=>URL.revokeObjectURL(url)
  },[file])
  return preview && preview.file===file ? preview.url : undefined
}
