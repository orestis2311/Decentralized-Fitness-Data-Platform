//Add reset button
//check that the correct file is being uploaded
//Add loading icon

import React, { useRef, useState } from "react";
import uploadIcon from "../../assets/uploadIcon.png";
import "./fileUpload.css";
import cloudUpload from "../../assets/cloudUpload.png";





const FileUpload = ({ onConverted, onBusyChange }) => {

    let fileInputRef = useRef(null);
    const [fileName, setFileName] = useState("");
    const [file, setFile] = useState(null);
    //const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [ttlURL, setTtlURL] = useState("");
    const [ttlName, setTtlName] = useState("");
    const [fileUploaded,setFileUploaded] = useState(false);





// This opens the file explorer
const handleSelectFile = () => {
    fileInputRef.current.click();
};

// This runs when a file is selected
const handleFileChange = (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  setFile(f);
  setFileName(f.name);
};

//cleans both the uploader and the display
const resetComponent = () => {
  setBusy(false);
  onBusyChange?.(false);//tell App we r no longer busy (so display stops showing "Converting…")
  setFile(null);
  setFileName("");
  //fileInputRef = null;
  setFileUploaded(false);//hide download link 
  setTtlURL("");
  setTtlName("");
  setFileUploaded(false);
  onConverted?.("");//clear the Turtle text --> makes box go back to plain black
  

};




const handleUploadFile = async () => {

  //CHECK - use the busy variable to create a loading icon for the user to see that the file is being converted
  //CHECK - create a reset button to reset the whole thing
  if (!file) return;
  setBusy(true);
  onBusyChange?.(true); //if onBusyChange exists call it


  try {
    const formData = new FormData();
    formData.append("file", file); // must match upload.single("file")

    const res = await fetch("http://localhost:3001/convert", { // <-- 3001
      method: "POST",
      body: formData,
    });
    if (!res.ok) throw new Error(await res.text());

    
    const ttlText = await res.text(); //get Turtle text for display


    const blob = new Blob([ttlText], { type: "text/turtle;charset=utf-8" });//download link
    const url = URL.createObjectURL(blob);
    setTtlURL(url);


    //const blob = await res.blob();
    //const url = URL.createObjectURL(blob);

    const dotIndex = fileName.lastIndexOf(".");
    const ttlFileName = dotIndex > -1 ? fileName.substring(0, dotIndex) + ".ttl" : fileName + ".ttl";//output filename always ends with .ttl
    //const ttlFileName = fileName.substring(0,dotIndex) + ".ttl";

    //setTtlURL(url);
    setTtlName(ttlFileName);
    
  



    //a.click(); uncomment this if u want the file to be downloaded automatically
   
    onConverted?.(ttlText); //send text upward so the bottom box can show it

    setFileUploaded(true);

  } catch (err) {
    console.error(err);
    onConverted?.("");//clears the turtle display box
    setFileUploaded(false);//resets the uploader to say that the file didnt upload successfully
  } finally {
    setFileUploaded(true);
    setBusy(false);
    onBusyChange?.(false);//hides the “Converting…” in the box
  }
};

  const LeftSide = (
    <div className="left-side">
      <button className="upload-btn" onClick={handleSelectFile}>Select File</button>
      {fileName && <span className="file-name">{fileName}</span>}
    </div>
  );

  






  return (
    <div className = "upload-box">
        
        <div className="upload-header">
           <img className="upload-icon" src={uploadIcon} alt="Upload" />
           <h3 className="upload-title">Upload Fitness File</h3>
        </div>

        <div className = "innerUpload-box">
            
            {

              fileUploaded?
              (file?
                (
                  <p className="upload-text">TTL file ready for download. Click "Done" to process a new file</p>

                )
                :
                (
                  null
                )
              )
              
              :(file?
                (
                  <>
                  <img className="cloud-icon" src={cloudUpload} alt="Upload file icon???idek"/>
                  <p className="upload-text">TCX file selected. Please upload the file or select a new file to upload</p>
                  </>
                )
                :
                (
                  <>
                  <img className="cloud-icon" src={cloudUpload} alt="i dont know what this is"/>
                  <p className="upload-text">Select your TCX file here</p>
                  </>
                )

              )
            }

              
            
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".tcx"
                className="hidden-input"
            />

            <div className="button-row">
            {file ? (
              busy ? (
                <>
                  {LeftSide}
                  <div className="loading" role="status" aria-live="polite">
                    <span className="spinner" aria-hidden="true" />
                  </div>
                </>
              ) : !fileUploaded ? (
                <>
                  {LeftSide}
                  <button
                    className="upload-confirm-btn"
                    onClick={handleUploadFile}
                  >
                    Upload file
                  </button>
                </>
              ) : (
                <button
                  className="newFileSelection-btn"
                  onClick={resetComponent}
                >
                  Done
                </button>
              )
            ) : (
              <div className="left-side">
                <button className="upload-btn" onClick={handleSelectFile}>
                  Select File
                </button>
              </div>
            )}
            </div>
        </div>

        <div className="supported">
            <div className="supported-title">Supported Formats</div>
            <div className="badge-row">
                <span className="badge badge-fit">.TCX</span>
            </div>
        </div>

        
        {ttlName &&(
        <div className = "download-footer">
            <a href = {ttlURL} download={ttlName} className="ttlDownload-a">Download Turtle file ("{ttlName}")</a>
        </div>
        )}


    </div>

  );
};

/*

-when the use selects a file, the user should see which file was selected
-the buttin then changes to upload file if file format is corrcet or displays some error message if incorrect format
 


*/

export default FileUpload;
