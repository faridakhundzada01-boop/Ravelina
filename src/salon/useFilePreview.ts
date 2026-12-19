import {useEffect,useState} from 'react'

export function useFilePreview(file?:File) {
  const [preview,show]=useState<{file:File,url:string}>()
  useEffect(()=>{
    if(!file)return
    const reader=new FileReader()
    reader.onload=()=>{
      if(typeof reader.result==='string') show({file,url:reader.result})
    }
    reader.readAsDataURL(file)
    return ()=>{reader.onload=null;reader.abort()}
  },[file])
  return preview && preview.file===file ? preview.url : undefined
}
