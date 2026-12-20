export function mulberry32(seed:number) {
  let state=seed>>>0
  return ()=>{
    state=(state+0x6D2B79F5)>>>0
    let z=Math.imul(state^(state>>>15),1|state)
    z^=z+Math.imul(z^(z>>>7),61|z)
    return ((z^(z>>>14))>>>0)/4294967296
  }
}

export function cholesky(matrix:number[][]) {
  const l=matrix.map(row=>row.map(()=>0))
  for(let i=0;i<l.length;i++) {
    for(let j=0;j<=i;j++) {
      let v=matrix[i][j]
      for(let k=0;k<j;k++) v-=l[i][k]*l[j][k]
      if(i===j && v<=0) throw new Error('Correlation matrix must be positive definite')
      l[i][j]=i===j ? Math.sqrt(v) : v/l[j][j]
    }
  }
  return l
}

// Paired order: grid/backlash, willingness/elasticity, then delay, diffusion and exit.
const matrix:number[][]=Array.from({length:7},(_,i)=>Array.from({length:7},(_,j)=>Number(i===j)))
matrix[0][1]=matrix[1][0]=-0.35
matrix[2][3]=matrix[3][2]=0.40
const lower=cholesky(matrix)

export function correlatedShocks(seed:number) {
  const random = mulberry32(seed)
  let spare:number|null=null
  function normal() {
    if(spare!==null) {
      const value=spare
      spare=null
      return value
    }
    const magnitude=Math.sqrt(-2*Math.log(1-random()))
    const theta=2*Math.PI*random()
    spare=magnitude*Math.sin(theta)
    return magnitude*Math.cos(theta)
  }
  return ()=>{
    const z=lower.map(normal)
    const shocks=lower.map((row,i)=>{
      let value=0
      for(let j=0;j<=i;j++) value+=row[j]*z[j]
      return value
    })
    const freeze=random()<0.20 ? 3+Math.floor(14*random()) : 0
    return {shocks,freeze}
  }
}

