import express, { Request, Response } from 'express';
import enrichRouter from "./routes/enrich.js";
const app = express()

app.use(express.json())
app.use("/enrich", enrichRouter);
const PORT = 3000

app.get("/health",(req: Request,res:Response) =>{

    res.status(200).json({
        "status":"ok"
    })
})

app.listen(PORT,()=>{
    console.log(`Server is running on ${PORT}`)
})