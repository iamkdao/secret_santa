import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"

export function SocialsPage() {
  const [photoUrl, setPhotoUrl] = useState<string>()
  const [camera, setCamera] = useState<"closed" | "opening" | "open">("closed")
  const [cameraError, setCameraError] = useState("")
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    return () => stopCamera(video)
  }, [])

  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl)
    }
  }, [photoUrl])

  async function openCamera() {
    setCameraError("")
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access requires HTTPS or localhost and a supported browser. You can still use the file input below.")
      return
    }

    setCamera("opening")
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      })
      const video = videoRef.current
      if (!video) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      video.srcObject = stream
      setCamera("open")
    } catch {
      setCamera("closed")
      setCameraError("Couldn’t open the camera. Check camera permissions or use the file input below.")
    }
  }

  function closeCamera() {
    stopCamera(videoRef.current)
    setCamera("closed")
  }

  function takePhoto() {
    const video = videoRef.current
    if (!video?.videoWidth || !video.videoHeight) return

    const canvas = document.createElement("canvas")
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext("2d")
    if (!context) return

    context.drawImage(video, 0, 0)
    closeCamera()
    canvas.toBlob((photo) => {
      if (photo && videoRef.current) setPhotoUrl(URL.createObjectURL(photo))
    }, "image/jpeg", 0.85)
  }

  return (
    <>
      <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Socials</h1>
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        aria-label="Camera preview"
        className={camera === "open" ? "mx-auto mt-4 max-h-80 w-full rounded-lg object-contain" : "hidden"}
      />
      <div className="mt-4 flex flex-wrap justify-center gap-4">
        {camera === "open" ? (
          <>
            <button type="button" className="font-medium underline" onClick={takePhoto}>Take photo</button>
            <button type="button" className="underline" onClick={closeCamera}>Close camera</button>
          </>
        ) : (
          <button type="button" className="font-medium underline disabled:opacity-50" disabled={camera === "opening"} onClick={openCamera}>
            {camera === "opening" ? "Opening camera…" : "Open camera"}
          </button>
        )}
      </div>
      {cameraError && <p className="mt-3 text-sm" role="status">{cameraError}</p>}
      <label className="mt-6 block font-medium" htmlFor="social-photo">
        Take or choose a photo
      </label>
      <input
        id="social-photo"
        className="mt-2 w-full rounded-lg border p-2 text-sm file:mr-2"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(event) => {
          const photo = event.currentTarget.files?.[0]
          if (photo && camera === "open") closeCamera()
          setPhotoUrl(photo ? URL.createObjectURL(photo) : undefined)
        }}
      />
      {photoUrl && (
        <img className="mx-auto mt-4 max-h-80 rounded-lg object-contain" src={photoUrl} alt="Selected photo preview" />
      )}
      <Link className="mt-6 inline-block font-medium underline underline-offset-4" to="/">
        Back to home
      </Link>
    </>
  )
}

function stopCamera(video: HTMLVideoElement | null) {
  if (video?.srcObject instanceof MediaStream) {
    video.srcObject.getTracks().forEach((track) => track.stop())
    video.srcObject = null
  }
}
